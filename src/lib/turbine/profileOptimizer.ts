import type { CatalogAirfoil, CatalogCombo, CatalogRoot } from "./catalogRegistry";
import { computeCascadeProfileAndSecondaryLoss } from "./losses";
import { evaluateSafetyFactor, MATERIALS, type MaterialId } from "./materials";

export interface StageOptimizationContext {
  dMeanM: number;
  bladeHeightM: number;
  rpm: number;
  tempC: number;
  bladeMaterialId: MaterialId;
  flowVelocityMs: number;
  kinematicViscosity: number;
  alpha1Deg: number;
  beta1Deg: number;
  beta2Deg: number;
  reaction: number;
  mach?: number | null;
  minSafetyFactor?: number;
}

export interface RankedProfileCandidate {
  airfoilCode: string;
  componentType: "rotor" | "stator" | "reversor";
  rootCode: string | null;
  rootFamily: "HG" | "TB" | "CUSTOM" | null;
  rootAxialWidthMm: number | null;
  chordMm: number;
  estimatedLossZeta: number;
  estimatedEtaGainPct: number;
  rootStressMPa: number | null;
  neckStressMPa: number | null;
  safetyFactor: number | null;
  status: "ok" | "warning" | "fallback";
  score: number;
  reason: string;
}

export interface ProfileRankingResult {
  winner: RankedProfileCandidate | null;
  topCandidates: RankedProfileCandidate[];
}

function getAirfoilComponentType(a: CatalogAirfoil): "rotor" | "stator" | "reversor" {
  const raw =
    (a as { componentType?: string }).componentType ??
    (typeof a.extraSpecs?.componentType === "string" ? a.extraSpecs.componentType : "rotor");
  if (raw === "stator") return "stator";
  if (raw === "reversor") return "reversor";
  return "rotor";
}

function extractChordMm(a: CatalogAirfoil): number {
  const fromSpec = Number(a.extraSpecs?.axialChordMm ?? a.extraSpecs?.chordMm);
  if (Number.isFinite(fromSpec) && fromSpec > 0) return fromSpec;
  if (a.points && a.points.length >= 2) {
    let minX = Infinity;
    let maxX = -Infinity;
    for (const p of a.points) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
    }
    if (Number.isFinite(minX) && maxX > minX) return Number((maxX - minX).toFixed(1));
  }
  const m = a.code.match(/^(\d{2})/);
  if (m) return Number(m[1]);
  return 25;
}

function extractTrailingEdgeMm(a: CatalogAirfoil): number | null {
  const te = Number(a.extraSpecs?.trailingEdgeMm);
  return Number.isFinite(te) && te > 0 ? te : null;
}

function rootCompactnessRank(root: CatalogRoot): number {
  // HG antes de TB quando ambos atendem, depois menor topWidthMm / neck1WidthMm
  const familyOrder = root.family === "HG" ? 0 : root.family === "CUSTOM" ? 1 : 2;
  return familyOrder * 1000 + root.topWidthMm * 10 + root.neck1WidthMm;
}

/**
 * Ranqueia pares (perfil de rotor + melhor pé compatível) por menor perda aerodinâmica
 * total (ζ_total => maior rendimento η_oi), respeitando FS >= minSafetyFactor.
 */
export function rankRotorProfileAndRootForStage(
  ctx: StageOptimizationContext,
  airfoils: readonly CatalogAirfoil[],
  roots: readonly CatalogRoot[],
  combos: readonly CatalogCombo[] = []
): ProfileRankingResult {
  const rotorAirfoils = airfoils.filter((a) => getAirfoilComponentType(a) === "rotor");
  if (rotorAirfoils.length === 0) {
    return { winner: null, topCandidates: [] };
  }

  const minFs = ctx.minSafetyFactor ?? 1.5;
  const mat = MATERIALS[ctx.bladeMaterialId] ?? MATERIALS.X20CrMo13;
  const rho = mat.densityKgM3;
  const omega = (2 * Math.PI * ctx.rpm) / 60;
  const rMean = Math.max(ctx.dMeanM / 2, 0.05);
  const hM = Math.max(ctx.bladeHeightM, 0.005);
  const deflectionDeg = Math.min(
    150,
    Math.max(20, 180 - (ctx.beta1Deg + ctx.beta2Deg))
  );

  const rootById = new Map<number, CatalogRoot>();
  const rootByCode = new Map<string, CatalogRoot>();
  for (const r of roots) {
    rootById.set(r.id, r);
    rootByCode.set(r.code, r);
  }

  const evaluated: RankedProfileCandidate[] = [];

  for (const af of rotorAirfoils) {
    const chordMm = extractChordMm(af);
    const chordM = chordMm / 1000;
    const teMm = extractTrailingEdgeMm(af);
    const pitchM = chordM * 0.75; // passo relativo ótimo t/b ≈ 0.75
    const re =
      ctx.kinematicViscosity > 0 && ctx.flowVelocityMs > 0
        ? (ctx.flowVelocityMs * chordM) / ctx.kinematicViscosity
        : 2e5;

    const loss = computeCascadeProfileAndSecondaryLoss({
      zeta_profile_base: 0.035,
      chord_b: chordM,
      blade_height_l: hM,
      pitch_t: pitchM,
      deflection_deg: deflectionDeg,
      reynolds_number: re,
    });
    const zetaWave =
      ctx.mach != null && ctx.mach > 1.0 ? Math.min(0.08 * Math.pow(ctx.mach - 1.0, 2), 0.12) : 0;
    const tePenalty =
      teMm && teMm > 0 ? Math.min(0.18 * (teMm / Math.max(chordMm * 0.3, 1)), 0.08) : 0;
    const zetaTotal = Math.min(loss.zeta_friction + zetaWave + loss.zeta_secondary + tePenalty, 0.35);

    // Força centrífuga da palheta
    const weightPerM =
      af.weightKgPerM && af.weightKgPerM > 0
        ? af.weightKgPerM
        : af.areaMm2 && af.areaMm2 > 0
          ? (af.areaMm2 * 1e-6) * rho
          : (chordM * chordM * 0.18) * rho;
    const bladeMassKg = weightPerM * hM;
    const fcN = bladeMassKg * omega * omega * rMean;
    const areaMm2 = af.areaMm2 && af.areaMm2 > 0 ? af.areaMm2 : (weightPerM / rho) * 1e6;
    const rootStressMPa = fcN / Math.max(areaMm2, 1);

    // Busca pés compatíveis nos combos; se não houver combo para o perfil, avalia todos os roots
    const matchingCombos = combos.filter(
      (c) => c.airfoilId === af.id || c.airfoilCode === af.code
    );
    const candidateRoots: Array<{ root: CatalogRoot; axialWidthMm: number }> = [];
    if (matchingCombos.length > 0) {
      for (const c of matchingCombos) {
        const r =
          (c.rootId ? rootById.get(c.rootId) : undefined) ??
          (c.rootCode ? rootByCode.get(c.rootCode) : undefined);
        if (r) {
          candidateRoots.push({
            root: r,
            axialWidthMm: c.defaultRootAxialWidthMm ?? r.topWidthMm,
          });
        }
      }
    } else {
      for (const r of roots) {
        candidateRoots.push({ root: r, axialWidthMm: r.topWidthMm });
      }
    }

    if (candidateRoots.length === 0) {
      // Sem pés cadastrados: avalia apenas pela raiz do aerofólio
      const safety = evaluateSafetyFactor({
        materialId: ctx.bladeMaterialId,
        tempC: ctx.tempC,
        stressMPa: rootStressMPa,
        minOkFactor: minFs,
      });
      const ok = safety.safetyFactor >= minFs;
      evaluated.push({
        airfoilCode: af.code,
        componentType: "rotor",
        rootCode: null,
        rootFamily: null,
        rootAxialWidthMm: null,
        chordMm,
        estimatedLossZeta: Number(zetaTotal.toFixed(4)),
        estimatedEtaGainPct: 0,
        rootStressMPa: Number(rootStressMPa.toFixed(1)),
        neckStressMPa: null,
        safetyFactor: Number(safety.safetyFactor.toFixed(2)),
        status: ok ? "ok" : "fallback",
        score: (ok ? 0 : 10) + zetaTotal,
        reason: `ζ=${zetaTotal.toFixed(3)} | Raiz ${rootStressMPa.toFixed(0)} MPa (FS=${safety.safetyFactor.toFixed(2)})`,
      });
      continue;
    }

    // Avalia todos os pés candidatos para este perfil
    const evaluatedRoots = candidateRoots.map(({ root, axialWidthMm }) => {
      const effNeckWidthMm =
        root.neck2WidthMm && root.neck2WidthMm > 0
          ? Math.min(root.neck1WidthMm, root.neck2WidthMm)
          : root.neck1WidthMm;
      const neckAreaMm2 = Math.max(effNeckWidthMm * axialWidthMm, 1);
      const neckStressMPa = fcN / neckAreaMm2;
      const governingMPa = Math.max(rootStressMPa, neckStressMPa);
      const safety = evaluateSafetyFactor({
        materialId: ctx.bladeMaterialId,
        tempC: ctx.tempC,
        stressMPa: governingMPa,
        minOkFactor: minFs,
      });
      return {
        root,
        axialWidthMm,
        neckStressMPa,
        fs: safety.safetyFactor,
        approved: safety.safetyFactor >= minFs,
        compactness: rootCompactnessRank(root),
      };
    });

    const approvedRoots = evaluatedRoots
      .filter((r) => r.approved)
      .sort((a, b) => a.compactness - b.compactness || b.fs - a.fs);

    const chosenRoot =
      approvedRoots[0] ??
      evaluatedRoots.sort((a, b) => b.fs - a.fs || a.compactness - b.compactness)[0];

    const isViable = chosenRoot.approved;
    // Menor score = melhor: viáveis sempre vêm antes de inviáveis; dentre viáveis, menor ζ_total
    const score =
      (isViable ? 0 : 10) +
      zetaTotal +
      chosenRoot.compactness * 1e-7 +
      chosenRoot.neckStressMPa * 1e-7;

    evaluated.push({
      airfoilCode: af.code,
      componentType: "rotor",
      rootCode: chosenRoot.root.code,
      rootFamily: chosenRoot.root.family,
      rootAxialWidthMm: chosenRoot.axialWidthMm,
      chordMm,
      estimatedLossZeta: Number(zetaTotal.toFixed(4)),
      estimatedEtaGainPct: 0,
      rootStressMPa: Number(rootStressMPa.toFixed(1)),
      neckStressMPa: Number(chosenRoot.neckStressMPa.toFixed(1)),
      safetyFactor: Number(chosenRoot.fs.toFixed(2)),
      status: isViable ? "ok" : "fallback",
      score,
      reason: `Menor ζ=${zetaTotal.toFixed(3)} | Pé ${chosenRoot.root.code} (FS=${chosenRoot.fs.toFixed(2)})`,
    });
  }

  evaluated.sort((a, b) => a.score - b.score);

  // Calcula ganho estimado de η em p.p. em relação à média dos avaliados
  const avgZeta =
    evaluated.reduce((acc, c) => acc + c.estimatedLossZeta, 0) / Math.max(evaluated.length, 1);
  for (const c of evaluated) {
    c.estimatedEtaGainPct = Number(((avgZeta - c.estimatedLossZeta) * 100).toFixed(2));
  }

  return {
    winner: evaluated[0] ?? null,
    topCandidates: evaluated.slice(0, 3),
  };
}

/**
 * Ranqueia perfis de estator/reversor por menor perda aerodinâmica total (ζ_total).
 */
export function rankStatorProfileForStage(
  ctx: StageOptimizationContext,
  statorAirfoils: readonly CatalogAirfoil[]
): ProfileRankingResult {
  const eligible = statorAirfoils.filter((a) => {
    const t = getAirfoilComponentType(a);
    return t === "stator" || t === "reversor";
  });
  if (eligible.length === 0) {
    return { winner: null, topCandidates: [] };
  }

  const hM = Math.max(ctx.bladeHeightM, 0.005);
  const deflectionDeg = Math.min(120, Math.max(25, 90 - ctx.alpha1Deg));

  const evaluated: RankedProfileCandidate[] = eligible.map((af) => {
    const chordMm = extractChordMm(af);
    const chordM = chordMm / 1000;
    const teMm = extractTrailingEdgeMm(af);
    const pitchM = chordM * 0.75;
    const re =
      ctx.kinematicViscosity > 0 && ctx.flowVelocityMs > 0
        ? (ctx.flowVelocityMs * chordM) / ctx.kinematicViscosity
        : 2e5;

    const loss = computeCascadeProfileAndSecondaryLoss({
      zeta_profile_base: 0.03,
      chord_b: chordM,
      blade_height_l: hM,
      pitch_t: pitchM,
      deflection_deg: deflectionDeg,
      reynolds_number: re,
    });
    const zetaWave =
      ctx.mach != null && ctx.mach > 1.0 ? Math.min(0.08 * Math.pow(ctx.mach - 1.0, 2), 0.12) : 0;
    const tePenalty =
      teMm && teMm > 0 ? Math.min(0.18 * (teMm / Math.max(chordMm * 0.3, 1)), 0.08) : 0;
    const zetaTotal = Math.min(loss.zeta_friction + zetaWave + loss.zeta_secondary + tePenalty, 0.35);

    return {
      airfoilCode: af.code,
      componentType: getAirfoilComponentType(af),
      rootCode: null,
      rootFamily: null,
      rootAxialWidthMm: null,
      chordMm,
      estimatedLossZeta: Number(zetaTotal.toFixed(4)),
      estimatedEtaGainPct: 0,
      rootStressMPa: null,
      neckStressMPa: null,
      safetyFactor: null,
      status: "ok",
      score: zetaTotal,
      reason: `Estator ${af.code} (ζ=${zetaTotal.toFixed(3)})`,
    };
  });

  evaluated.sort((a, b) => a.score - b.score);
  const avgZeta =
    evaluated.reduce((acc, c) => acc + c.estimatedLossZeta, 0) / Math.max(evaluated.length, 1);
  for (const c of evaluated) {
    c.estimatedEtaGainPct = Number(((avgZeta - c.estimatedLossZeta) * 100).toFixed(2));
  }

  return {
    winner: evaluated[0] ?? null,
    topCandidates: evaluated.slice(0, 3),
  };
}
