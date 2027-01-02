import {getCatalogSnapshot} from "./catalogRegistry";
import { injectorAdmission, type InjectorSegment } from "./injector";
import { CycleBalance, Extraction } from "./cycleBalance";
import type { CatalogAirfoil, CatalogCombo, CatalogRoot } from "./catalogRegistry";
import {
  generateParametricProfile,
  type ParametricProfileResult,
} from "./parametricProfile";
import {
  type RankedProfileCandidate,
  rankRotorProfileAndRootForStage,
  rankStatorProfileForStage,
} from "./profileOptimizer";
import {
  evaluateSafetyFactor,
  interpolateMaterialAtTemp,
  MATERIALS,
  type MaterialId,
  type SafetyStatus,
} from "./materials";
import {
  evaluateBladeRootStressFromCatalog,
  type StageProfileRef,
} from "./mechanics";
import { type DiameterRefMode, type StageCascadeIn } from "./stage1d";
import { SteamProperties } from "./steamProps";
import {
  type PipeNozzleResult,
  type SeatType,
  ValveSizing,
  type ValveSizingResult,
} from "./valveSizing";

export type PreliminaryArchitecture = "action" | "reaction" | "curtis_action";
export type ProfileStrategy = "existing" | "new_parametric" | "auto";

export type { StatorRole } from "./stage1d";

const REACTION_THRESHOLD = 0.35;

export function inferPreliminaryArchitecture(sections: { reaction: number[] }[]): PreliminaryArchitecture {
  const values = sections.flatMap(section => section.reaction).filter(Number.isFinite);
  const mean = values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
  return mean >= REACTION_THRESHOLD ? "reaction" : "action";
}

function estimateRotorBladeCount(dMeanMm: number, chordMm: number, pitchToChord: number) {
  return Math.max(20, Math.round((Math.PI * dMeanMm) / (pitchToChord * chordMm)));
}

export interface PreliminaryStatorProfile {
  id?: number;
  code: string;
  chord_mm?: number | null;
  pitch_mm?: number | null;
  trailing_edge_mm?: number | null;
  inlet_angle_deg?: number | null;
  outlet_angle_deg?: number | null;
}

export interface PreliminaryDesignInput {
  statorProfiles?: PreliminaryStatorProfile[];
  P_in_pa: number;
  T_in_k: number;
  P_ex_pa: number;
  m_dot_in_kg_s: number;
  rpm: number;
  extractions?: Array<{ pressure_pa: number; mass_flow_kg_s: number }>;
  architecture: PreliminaryArchitecture;
  e_partial_first_stage?: number;
  injector_segments?: InjectorSegment[];
  /** Referência de diâmetro padrão das seções geradas: "mean" (Dm, padrão) ou "collar" (Dc constante) */
  diameterMode?: DiameterRefMode;
  /** Referência de diâmetro por seção (sobrescreve diameterMode quando informado) */
  sectionDiameterModes?: DiameterRefMode[];
  blade_material_id?: MaterialId;
  targetTipSpeedMaxMs?: number;
  uOverC0Target?: number;
  referenceAxialVelocityMs?: number;
  fixedStagesPerSection?: number[];
  /** Geometria de referência opcional, sem impor o número de estágios. */
  sections_geometry?: Array<{
    d_mean_m: number[];
    reaction: number[];
    diameter_mode?: DiameterRefMode;
  }>;
  minBladeHeightMm?: number;
  maxL2OverDm?: number;
  maxCentrifugalStressMPa?: number;
  minSafetyFactor?: number;
  taperFactorK?: number;
  densityKgM3?: number;
  // Opções de válvulas
  includeValves?: boolean;
  valveCountHP?: number;
  valveSeatType?: SeatType;
  valveTargetVelocityMs?: number;
  valveMaxDpRel?: number;
  valveZetaOpen?: number;
  /** Otimização automática de perfil/pé por menor perda (maior η_oi) */
  optimizeForEfficiency?: boolean;
  /** Estratégia de origem dos perfis: catálogo existente, novo paramétrico ou automático */
  profileStrategy?: ProfileStrategy;
  catalogAirfoils?: CatalogAirfoil[];
  bladeRoots?: CatalogRoot[];
  bladeCombos?: CatalogCombo[];
}

export interface PreliminarySectionGeometry {
  d_mean_m: number[];
  reaction: number[];
  delta_tip_m: number[];
  diameter_mode: DiameterRefMode;
  profile_ref?: (StageProfileRef | null)[];
  root_axial_width_mm?: (number | null)[];
  alpha1_deg?: number[];
  cascade?: (StageCascadeIn | null)[];
  profile_sources?: Array<"catalog" | "parametric">;
  generated_profiles?: Array<ParametricProfileResult | null>;
}

export interface SuggestedValveGroup {
  stageType: "HP" | "LP";
  P_in_pa: number;
  T_in_k: number;
  totalFlowKgS: number;
  valves: ValveSizingResult[];
  weightedDpRel: number;
  pipeNozzle?: PipeNozzleResult;
}

export interface PreliminaryDesignSummary {
  totalStages: number;
  estimatedPowerMW: number;
  uOverC0Target: number;
  maxEstimatedStressMPa: number;
  stressLimitMPa: number;
  criticalStageLabel: string;
  bladeMaterialId: MaterialId;
  stressStatus: SafetyStatus;
  hpValveCount?: number;
  hpWeightedDpPct?: number;
  lpValveCount?: number;
  lpWeightedDpPct?: number;
  stageCountWarnings?: string[];
  assignedStatorStages?: number;
  assignedProfileStages?: number;
  unassignedProfileStages?: number;
  selectionReasons?: string[];
  topProfileCandidates?: Array<{ stage: string; candidates: RankedProfileCandidate[] }>;
  profileStrategy?: ProfileStrategy;
  stageProfileMeta?: Array<{
    stage: string;
    profileSource: "catalog" | "parametric";
    reason: string;
    generatedProfile?: ParametricProfileResult;
  }>;
}

export interface PreliminaryDesignResult {
  sections_geometry: PreliminarySectionGeometry[];
  injector_segments?: InjectorSegment[];
  suggestedValves?: {
    hp: SuggestedValveGroup;
    lp?: SuggestedValveGroup;
  };
  summary: PreliminaryDesignSummary;
  warnings: string[];
}

/**
 * Distribui `totalNozzles` inteiros positivos (>= 1) proporcionalmente a `fractions`
 * pelo método de maior resto (largest remainder / Hamilton), garantindo soma exata.
 */
export function distributeNozzlesByFractions(
  totalNozzles: number,
  fractions: readonly number[]
): number[] {
  const n = fractions.length;
  if (n === 0) return [];
  const safeTotal = Math.max(n, Math.round(totalNozzles));
  const sumFrac = fractions.reduce((acc, f) => acc + Math.max(f, 0), 0);
  const norm = sumFrac > 0 ? fractions.map((f) => Math.max(f, 0) / sumFrac) : fractions.map(() => 1 / n);

  const exact = norm.map((f) => f * safeTotal);
  const base = exact.map((e) => Math.max(1, Math.floor(e)));
  let diff = safeTotal - base.reduce((acc, v) => acc + v, 0);

  if (diff > 0) {
    const order = exact
      .map((e, idx) => ({ idx, rem: e - Math.floor(e) }))
      .sort((a, b) => b.rem - a.rem || a.idx - b.idx);
    for (let k = 0; k < diff; k++) {
      base[order[k % n].idx] += 1;
    }
  } else if (diff < 0) {
    const order = base
      .map((v, idx) => ({ idx, v, rem: exact[idx] - Math.floor(exact[idx]) }))
      .sort((a, b) => a.rem - b.rem || b.v - a.v);
    for (const item of order) {
      while (diff < 0 && base[item.idx] > 1) {
        base[item.idx] -= 1;
        diff += 1;
      }
      if (diff === 0) break;
    }
  }

  return base;
}

interface PreliminaryProfileCandidate {
  ref: StageProfileRef;
  label: string;
  defaultRootWidthMm: number;
  chordMm: number;
  minHeightMm: number;
  maxHeightMm: number;
}

const PRELIMINARY_PROFILE_CANDIDATES: readonly PreliminaryProfileCandidate[] = [
  {
    ref: { type: "20A115", size: 20, fixationHG: 20 },
    label: "20A115 / HG-20",
    defaultRootWidthMm: 20,
    chordMm: 20,
    minHeightMm: 0,
    maxHeightMm: 45,
  },
  {
    ref: { type: "25A115", size: 25, fixationHG: 16 },
    label: "25A115 / HG-16",
    defaultRootWidthMm: 16,
    chordMm: 25,
    minHeightMm: 15,
    maxHeightMm: 65,
  },
  {
    ref: { type: "25A115", size: 25, fixationHG: 20 },
    label: "25A115 / HG-20",
    defaultRootWidthMm: 20,
    chordMm: 25,
    minHeightMm: 20,
    maxHeightMm: 90,
  },
  {
    ref: { type: "32A115", size: 32, fixationHG: 20 },
    label: "32A115 / HG-20",
    defaultRootWidthMm: 20,
    chordMm: 32,
    minHeightMm: 30,
    maxHeightMm: 120,
  },
  {
    ref: { type: "32A115", size: 32, fixationTB25: 25 },
    label: "32A115 / TB-25",
    defaultRootWidthMm: 25,
    chordMm: 32,
    minHeightMm: 35,
    maxHeightMm: 180,
  },
  {
    ref: { type: "36A115", size: 36, fixationTB32: 32 },
    label: "36A115 / TB-32",
    defaultRootWidthMm: 32,
    chordMm: 36,
    minHeightMm: 50,
    maxHeightMm: 260,
  },
  {
    ref: { type: "50A127", size: 50, fixationTB40: 40 },
    label: "50A127 / TB-40",
    defaultRootWidthMm: 40,
    chordMm: 50,
    minHeightMm: 70,
    maxHeightMm: 9999,
  },
];

function catalogCandidates():readonly PreliminaryProfileCandidate[]{
  const {combos,roots,airfoils}=getCatalogSnapshot();
  if(!combos.length && !roots.length) return PRELIMINARY_PROFILE_CANDIDATES;
  const candidates:PreliminaryProfileCandidate[]=[];
  for(const combo of combos){
    const af=airfoils.find(a=>a.id===combo.airfoilId);
    const root=roots.find(r=>r.id===combo.rootId);
    if(!af||!root||(af.componentType && af.componentType!=="rotor"))continue;
    const builtin=PRELIMINARY_PROFILE_CANDIDATES.find(c=>c.label===combo.label);
    const shape=builtin??PRELIMINARY_PROFILE_CANDIDATES.find(c=>c.ref.type===af.code);
    const chordMm=af.axialChordMm??shape?.chordMm;
    if(!chordMm||chordMm<=0)continue;
    const width=combo.defaultRootAxialWidthMm??root.topWidthMm;
    candidates.push({ref:builtin?.ref??{type:"CUSTOM_COMBO",label:combo.label,airfoilCode:af.code,rootCode:root.code,defaultRootAxialWidthMm:width},
      label:combo.label,defaultRootWidthMm:width,chordMm,minHeightMm:shape?.minHeightMm??0,maxHeightMm:shape?.maxHeightMm??Infinity});
  }
  return candidates.sort((a,b)=>a.chordMm-b.chordMm);
}

export interface PreliminaryStageProfileSelection {
  profileRef: StageProfileRef;
  rootAxialWidthMm: number;
  chordMm: number;
  safetyFactor: number;
  warning?: string;
}

/**
 * Seleciona automaticamente o menor perfil/pé do catálogo que atende à proporção
 * geométrica básica e ao fator de segurança mínimo na temperatura da seção.
 */
export function selectPreliminaryProfileForStage(params: {
  stageGlobal: number;
  dmStageM: number;
  l2StageM: number;
  rpm: number;
  tempSecC: number;
  materialId: MaterialId;
  minSafetyFactor: number;
}): PreliminaryStageProfileSelection {
  const { stageGlobal, dmStageM, l2StageM, rpm, tempSecC, materialId, minSafetyFactor } = params;
  const l2Mm = l2StageM * 1000;

  let bestOverall: { cand: PreliminaryProfileCandidate; fs: number } | null = null;
  let firstSafeAnyHeight: { cand: PreliminaryProfileCandidate; fs: number } | null = null;

  for (const cand of catalogCandidates()) {
    const stress = evaluateBladeRootStressFromCatalog({
      dMeanM: dmStageM,
      bladeHeightM: l2StageM,
      rpm,
      profileRef: cand.ref,
      rootAxialWidthMm: cand.defaultRootWidthMm,
    });
    if (!stress) continue;
    const governingMPa = Math.max(
      stress?.airfoilRootStressMPa ?? 0,
      stress?.neckStressMPa ?? 0
    );
    const safety = evaluateSafetyFactor({
      materialId,
      tempC: tempSecC,
      stressMPa: governingMPa,
      minOkFactor: minSafetyFactor,
    });
    const fs = Number.isFinite(safety.safetyFactor) ? safety.safetyFactor : 99;

    if (!bestOverall || fs > bestOverall.fs) {
      bestOverall = { cand, fs };
    }
    if (fs >= minSafetyFactor) {
      if (!firstSafeAnyHeight) {
        firstSafeAnyHeight = { cand, fs };
      }
      if (l2Mm >= cand.minHeightMm && l2Mm <= cand.maxHeightMm) {
        return {
          profileRef: cand.ref,
          rootAxialWidthMm: cand.defaultRootWidthMm,
          chordMm: cand.chordMm,
          safetyFactor: fs,
        };
      }
    }
  }

  if (firstSafeAnyHeight) {
    return {
      profileRef: firstSafeAnyHeight.cand.ref,
      rootAxialWidthMm: firstSafeAnyHeight.cand.defaultRootWidthMm,
      chordMm: firstSafeAnyHeight.cand.chordMm,
      safetyFactor: firstSafeAnyHeight.fs,
    };
  }

  if (!bestOverall) throw new Error("Nenhuma combinação com dados de seção e corda disponíveis para o pré-projeto.");
  const fallback = bestOverall;
  return {
    profileRef: fallback.cand.ref,
    rootAxialWidthMm: fallback.cand.defaultRootWidthMm,
    chordMm: fallback.cand.chordMm,
    safetyFactor: fallback.fs,
    warning: `[E${stageGlobal}] Nenhum perfil do catálogo atingiu FS ≥ ${minSafetyFactor} (${materialId} a ${tempSecC.toFixed(0)} °C). Selecionado ${fallback.cand.label} (FS = ${fallback.fs.toFixed(2)}).`,
  };
}

/**
 * Estima o ângulo construtivo de entrada da palheta móvel β1sk [deg] via triângulo
 * de velocidades 1D simplificado (limitado à faixa física 15°..135°).
 */
export function estimatePreliminaryBeta1Deg(params: {
  uStageMs: number;
  dhStageJkg: number;
  reaction: number;
}): number {
  const { uStageMs, dhStageJkg, reaction } = params;
  const alpha1Deg = reaction >= 0.45 ? 18.0 : 14.0;
  const alpha1Rad = (alpha1Deg * Math.PI) / 180.0;
  const hNozzle = Math.max((1.0 - reaction) * dhStageJkg, 100.0);
  const c1 = 0.96 * Math.sqrt(2.0 * hNozzle);
  const c1u = c1 * Math.cos(alpha1Rad);
  const c1a = c1 * Math.sin(alpha1Rad);
  const w1u = c1u - uStageMs;
  const beta1Raw = (Math.atan2(c1a, w1u) * 180.0) / Math.PI;
  const clamped = Math.min(135.0, Math.max(15.0, Number.isFinite(beta1Raw) ? beta1Raw : 45.0));
  return Number(clamped.toFixed(1));
}

export function estimatePreliminaryAlpha1Deg(params: {
  architecture: PreliminaryArchitecture;
  reaction: number;
  uOverC0: number;
}): number {
  const rho = Number.isFinite(params.reaction) ? params.reaction : 0.1;
  const ratio = Number.isFinite(params.uOverC0) ? params.uOverC0 : 0.48;
  const curtis = params.architecture === "curtis_action";
  const [min, max, target] = curtis || rho <= 0.05
    ? [12, 16, curtis ? 0.25 : 0.48]
    : rho >= 0.4 ? [18, 26, 0.7] : [14, 20, 0.48];
  // Interpolação preliminar em torno da razão de velocidades de referência.
  const angle = (min + max) / 2 + 10 * (ratio - target);
  return Number(Math.min(max, Math.max(min, angle)).toFixed(1));
}

export function selectPreliminaryStatorProfileForStage(params: {
  statorProfiles: PreliminaryStatorProfile[];
  l2StageM: number;
  rotorChordMm: number;
  alpha1Deg: number;
}): PreliminaryStatorProfile | undefined {
  const { rotorChordMm, l2StageM, alpha1Deg } = params;
  // Altura/corda de referência 2, com maior peso para o porte do rotor.
  const target = 0.75 * rotorChordMm + 0.25 * Math.min(2 * rotorChordMm, l2StageM * 500);
  let best: PreliminaryStatorProfile | undefined;
  let bestScore = Infinity;
  for (const profile of params.statorProfiles) {
    const { chord_mm: chord, outlet_angle_deg: angle } = profile;
    if (!profile.code?.trim()) continue;
    if (chord != null && (!Number.isFinite(chord) || chord <= 0)) continue;
    const sizeError = chord == null ? 0.5 : Math.abs(Math.log(chord / target));
    const angleError = angle == null || !Number.isFinite(angle) ? 0.5 : Math.abs(angle - alpha1Deg) / 10;
    const score = sizeError + angleError;
    if (score < bestScore) {
      bestScore = score;
      best = profile;
    }
  }
  return best;
}

export function generatePreliminaryDesign(
  input: PreliminaryDesignInput
): PreliminaryDesignResult {
  if (input.P_in_pa <= input.P_ex_pa) {
    throw new Error("Pressão de admissão (P_in_pa) deve ser maior que exaustão (P_ex_pa).");
  }
  if (input.m_dot_in_kg_s <= 0) {
    throw new Error("Vazão mássica (m_dot_in_kg_s) deve ser maior que zero.");
  }
  if (input.rpm <= 0) {
    throw new Error("Rotação (rpm) deve ser maior que zero.");
  }

  const architecture = input.architecture ?? "action";
  const diameterMode: DiameterRefMode = input.diameterMode ?? "mean";
  const materialId: MaterialId = input.blade_material_id ?? "X20CrMo13";
  const matSpec = MATERIALS[materialId] ?? MATERIALS.X20CrMo13;
  const rho = input.densityKgM3 ?? matSpec.densityKgM3;
  const targetTipSpeedMax = input.targetTipSpeedMaxMs ?? 280;
  const minBladeHeightM = (input.minBladeHeightMm ?? 12) / 1000;
  const maxL2OverDm = input.maxL2OverDm ?? 0.25;
  const minSafetyFactor = input.minSafetyFactor ?? 1.5;
  const taperFactorK = input.taperFactorK ?? 0.75;
  const omega = (2 * Math.PI * input.rpm) / 60;

  const uOverC0Target = input.uOverC0Target ?? (architecture === "reaction" ? 0.7 : 0.48);
  const caRef = input.referenceAxialVelocityMs ?? 95;
  if (![uOverC0Target, caRef].every(v => Number.isFinite(v) && v > 0)) {
    throw new Error("u/c₀ e velocidade axial de referência devem ser positivos e finitos.");
  }

  const extractions: Extraction[] = (input.extractions ?? []).map((e) => ({
    pressure: e.pressure_pa,
    mass_flow: e.mass_flow_kg_s,
  }));

  const cycle = CycleBalance.solve(
    input.P_in_pa,
    input.T_in_k,
    input.P_ex_pa,
    input.m_dot_in_kg_s,
    extractions
  );

  const sections_geometry: PreliminarySectionGeometry[] = [];
  const warnings: string[] = [];
  const selectionReasons: string[] = [];
  const topProfileCandidates: Array<{ stage: string; candidates: RankedProfileCandidate[] }> = [];
  const stageProfileMeta: Array<{
    stage: string;
    profileSource: "catalog" | "parametric";
    reason: string;
    generatedProfile?: ParametricProfileResult;
  }> = [];
  const profileStrategy: ProfileStrategy = input.profileStrategy ?? "existing";
  let assignedStatorStages = 0;

  let globalStageIdx = 0;
  let maxEstimatedStressMPa = 0;
  let governingStressLimitMPa = input.maxCentrifugalStressMPa ?? 450;
  let criticalStageLabel = "E1";

  const stageCountWarnings: string[] = [];
  const fixed = input.fixedStagesPerSection;
  if (fixed != null && (!Array.isArray(fixed) || fixed.length > cycle.sections.length ||
      fixed.some(z => !Number.isInteger(z) || z < 1 || z > 18))) {
    throw new Error("Informe de 1 a 18 estágios por seção existente.");
  }

  for (let secIdx = 0; secIdx < cycle.sections.length; secIdx++) {
    const sec = cycle.sections[secIdx];
    const dhIsen = Math.max(sec.h_drop_iso, 20_000); // J/kg
    const tempSecC = Math.max(sec.inlet.T - 273.15, 40);
    const matAtTemp = interpolateMaterialAtTemp(materialId, tempSecC);
    const matLimitMPa = matAtTemp.yieldMPa / Math.max(minSafetyFactor, 1.0);
    const sigmaLimitMPa = Math.min(
      input.maxCentrifugalStressMPa ?? 450,
      matLimitMPa
    );
    if (secIdx === 0 || sigmaLimitMPa < governingStressLimitMPa) {
      governingStressLimitMPa = sigmaLimitMPa;
    }

    // 1. Diâmetro médio inicial limitado por U_max e altura mínima na entrada
    const dmMaxByU = (60 * targetTipSpeedMax) / (Math.PI * input.rpm);
    const vDotIn = sec.mass_flow * sec.inlet.v;
    const areaIn = vDotIn / caRef;
    const dmMaxByMinH = areaIn / (Math.PI * minBladeHeightM);
    // A rampa média atinge o limite de velocidade. Cada roda é limitada individualmente.
    let dmBase = Math.min(dmMaxByU / 1.04, Math.max(0.24, dmMaxByMinH));
    const ref = input.sections_geometry?.[secIdx];
    const hasReference = ref && ref.d_mean_m.length > 0 &&
      ref.d_mean_m.every(d => Number.isFinite(d) && d > 0);
    if (hasReference && ref.diameter_mode !== "collar" && ref.reaction.length) {
      const meanReaction = ref.reaction.reduce((sum, r) => sum + r, 0) / ref.reaction.length;
      if ((meanReaction >= REACTION_THRESHOLD) !== (architecture === "reaction")) {
        stageCountWarnings.push(`Seção ${secIdx + 1}: reação média de referência ${meanReaction.toFixed(2)} incompatível com a arquitetura escolhida. Diâmetros recalculados.`);
      } else {
        // Δh varia com u². Reproduz a média quadrática de Dm das rodas da rampa.
        const diameters = architecture === "curtis_action" && secIdx === 0
          ? ref.d_mean_m.slice(1) : ref.d_mean_m;
        if (diameters.length) {
          const rms = Math.sqrt(diameters.reduce((sum, d) => sum + d * d, 0) / diameters.length);
          dmBase = Math.min(dmBase, rms / 1.04);
        }
      }
    }
    const dmCurtis = Math.min(dmMaxByU, dmBase * 1.12);
    const uCurtis = Math.PI * dmCurtis * input.rpm / 60;
    const uBase = (Math.PI * dmBase * input.rpm) / 60;

    // 2. Número de estágios Z
    const uAvg = Math.min(targetTipSpeedMax, uBase * 1.04);
    const dhTarget = Math.pow(uAvg / (uOverC0Target * Math.SQRT2), 2);
    let zSection: number;
    let hasRegulatingFirst = false;

    if (architecture === "curtis_action" && secIdx === 0) {
      hasRegulatingFirst = true;
      const dhCurtis = Math.pow(uCurtis / (0.24 * Math.SQRT2), 2);
      const dhRem = Math.max(0, dhIsen - dhCurtis);
      const dhRateau = Math.max(dhTarget, 25_000);
      const zRem = dhRem > 0 ? Math.max(1, Math.round(dhRem / dhRateau)) : 0;
      zSection = Math.min(18, Math.max(1, 1 + zRem));
    } else {
      const dhStageTarget = Math.max(dhTarget, 20_000);
      zSection = Math.min(18, Math.max(1, Math.round(dhIsen / dhStageTarget)));
    }

    const fixedZ = fixed?.[secIdx];
    if (fixedZ != null && fixedZ !== zSection) {
      stageCountWarnings.push(`Seção ${secIdx + 1}: ${fixedZ} estágios fixados na carcaça, estimativa automática de ${zSection}.`);
      zSection = fixedZ;
    } else if (hasReference && zSection !== ref.d_mean_m.length) {
      stageCountWarnings.push(`Seção ${secIdx + 1}: ${zSection} estágios estimados para u/c₀ = ${uOverC0Target}, referência com ${ref.d_mean_m.length}.`);
    }

    const d_mean_m: number[] = [];
    const reaction: number[] = [];
    const delta_tip_m: number[] = [];
    const profile_ref: (StageProfileRef | null)[] = [];
    const root_axial_width_mm: (number | null)[] = [];
    const alpha1_deg: number[] = [];
    const cascade: (StageCascadeIn | null)[] = [];
    const profile_sources: Array<"catalog" | "parametric"> = [];
    const generated_profiles: Array<ParametricProfileResult | null> = [];
    const dhStageEst = dhIsen / Math.max(zSection, 1);

    // 3. Progressão estágio a estágio + verificação de tensão centrífuga
    for (let stIdx = 0; stIdx < zSection; stIdx++) {
      globalStageIdx++;
      const frac = zSection > 1 ? stIdx / (zSection - 1) : 1.0;

      // Volume específico interpolado em escala logarítmica ao longo da seção
      const vStage =
        sec.inlet.v *
        Math.pow(Math.max(sec.outlet.v / Math.max(sec.inlet.v, 1e-5), 1.0), frac);
      const areaStage = (sec.mass_flow * vStage) / caRef;

      let dmStage =
        hasRegulatingFirst && stIdx === 0
          ? dmCurtis
          : Math.min(dmMaxByU, dmBase * (1 + 0.08 * frac));

      let l2Stage = areaStage / (Math.PI * dmStage);

      // Se l2 / Dm > maxL2OverDm, tenta crescer Dm dentro de targetTipSpeedMax
      if (l2Stage / dmStage > maxL2OverDm && dmStage < dmMaxByU) {
        const dmNeeded = Math.sqrt(areaStage / (Math.PI * maxL2OverDm));
        dmStage = Math.min(dmMaxByU, Math.max(dmStage, dmNeeded));
        l2Stage = areaStage / (Math.PI * dmStage);
      }

      // Tensão centrífuga estimada: sigma_cf = k * rho * omega^2 * r_m * l2
      let sigmaCfMPa = (taperFactorK * rho * omega * omega * (dmStage / 2) * l2Stage) / 1e6;

      // Se exceder limite e houver folga de velocidade periférica, tenta aliviar l2 ajustando Dm
      if (sigmaCfMPa > sigmaLimitMPa && dmStage < dmMaxByU) {
        dmStage = dmMaxByU;
        l2Stage = areaStage / (Math.PI * dmStage);
        sigmaCfMPa = (taperFactorK * rho * omega * omega * (dmStage / 2) * l2Stage) / 1e6;
      }

      if (sigmaCfMPa > maxEstimatedStressMPa) {
        maxEstimatedStressMPa = sigmaCfMPa;
        criticalStageLabel = `E${globalStageIdx}`;
      }

      if (sigmaCfMPa > sigmaLimitMPa) {
        warnings.push(
          `[CRÍTICO | E${globalStageIdx}] Tensão centrífuga estimada (${sigmaCfMPa.toFixed(1)} MPa) excede o limite de ${sigmaLimitMPa.toFixed(1)} MPa (${materialId}, FS=${minSafetyFactor}). Recomenda-se palheta afilada/torcida (reduzir k) ou reduzir RPM.`
        );
      }

      if (l2Stage < minBladeHeightM) {
        warnings.push(
          `[E${globalStageIdx}] Altura estimada da palheta (${(l2Stage * 1000).toFixed(1)} mm) abaixo do mínimo (${(minBladeHeightM * 1000).toFixed(0)} mm).`
        );
      }

      if (l2Stage / dmStage > maxL2OverDm) {
        warnings.push(
          `[E${globalStageIdx}] Esbeltez estimada l2/Dm = ${(l2Stage / dmStage).toFixed(2)} > ${maxL2OverDm.toFixed(2)} (exige perfilamento radial / palheta torcida).`
        );
      }

      const reactVal =
        hasRegulatingFirst && stIdx === 0
          ? 0.05
          : architecture === "reaction"
            ? Number((0.48 + 0.02 * frac).toFixed(2))
            : Number((0.08 + 0.1 * frac).toFixed(2));

      const secDiameterMode: DiameterRefMode =
        input.sectionDiameterModes?.[secIdx] ?? diameterMode;

      if (secDiameterMode === "collar") {
        // Em modo Ø colar, mantemos Dc constante ao longo da seção (referência no 1º estágio)
        const dcRef =
          d_mean_m.length === 0
            ? Math.max(dmStage - l2Stage, 0.05)
            : d_mean_m[0];
        d_mean_m.push(Number(dcRef.toFixed(4)));
      } else {
        d_mean_m.push(Number(dmStage.toFixed(4)));
      }
      reaction.push(reactVal);
      delta_tip_m.push(architecture === "reaction" ? 0.0003 : 0.0004);

      // Seleção automática de perfil + pé (fixação) e ângulo construtivo β1sk
      const uStage = omega * (dmStage / 2);
      const beta1Deg = estimatePreliminaryBeta1Deg({
        uStageMs: uStage,
        dhStageJkg: dhStageEst,
        reaction: reactVal,
      });

      const useOptimizer =
        input.optimizeForEfficiency !== false &&
        (input.catalogAirfoils?.length ?? 0) > 0 &&
        (input.bladeRoots?.length ?? 0) > 0;

      let chosenProfileRef: StageProfileRef | null = null;
      let chosenRootWidthMm: number | null = null;
      let chosenChordMm: number = 25;
      let stageProfileSource: "catalog" | "parametric" = "catalog";
      let stageGeneratedProfile: ParametricProfileResult | null = null;
      let stageGeneratedStatorProfile: ParametricProfileResult | null = null;
      let stageReason = "";

      const flowVelEst = Math.max(caRef / Math.sin((16 * Math.PI) / 180), 80);
      const kinViscEst = Math.max(sec.inlet.mu * sec.inlet.v, 1e-7);
      const alpha1Est = reactVal >= 0.45 ? 18 : 14;
      const beta2Est = reactVal >= 0.45 ? 24 : 20;

      if (profileStrategy === "new_parametric") {
        stageGeneratedProfile = generateParametricProfile({
          componentType: "rotor",
          dMeanM: dmStage,
          bladeHeightM: l2Stage,
          inletAngleDeg: beta1Deg,
          outletAngleDeg: beta2Est,
          flowVelocityMs: flowVelEst,
          kinematicViscosity: kinViscEst,
        });
        stageGeneratedStatorProfile = generateParametricProfile({
          componentType: "stator",
          dMeanM: dmStage,
          bladeHeightM: l2Stage,
          inletAngleDeg: 90,
          outletAngleDeg: alpha1Est,
          flowVelocityMs: flowVelEst,
          kinematicViscosity: kinViscEst,
        });
        stageProfileSource = "parametric";
        chosenChordMm = stageGeneratedProfile.chordAxialMm;
        stageReason = `E${globalStageIdx}: Novo perfil paramétrico | b=${stageGeneratedProfile.chordAxialMm.toFixed(1)} mm, Z=${stageGeneratedProfile.bladeCountZ}, O=${stageGeneratedProfile.throatMm.toFixed(1)} mm, ζ=${stageGeneratedProfile.estimatedLossZeta.toFixed(3)}`;
        selectionReasons.push(stageReason);
      } else if (useOptimizer && input.catalogAirfoils && input.bladeRoots) {
        const optCtx = {
          dMeanM: dmStage,
          bladeHeightM: l2Stage,
          rpm: input.rpm,
          tempC: tempSecC,
          bladeMaterialId: materialId,
          flowVelocityMs: flowVelEst,
          kinematicViscosity: kinViscEst,
          alpha1Deg: alpha1Est,
          beta1Deg,
          beta2Deg: beta2Est,
          reaction: reactVal,
          minSafetyFactor,
        };
        const rotorRank = rankRotorProfileAndRootForStage(
          optCtx,
          input.catalogAirfoils,
          input.bladeRoots,
          input.bladeCombos ?? []
        );
        const catalogViable =
          rotorRank.winner != null &&
          rotorRank.winner.rootCode != null &&
          rotorRank.winner.status !== "fallback";

        if (profileStrategy === "auto" && !catalogViable) {
          stageGeneratedProfile = generateParametricProfile({
            componentType: "rotor",
            dMeanM: dmStage,
            bladeHeightM: l2Stage,
            inletAngleDeg: beta1Deg,
            outletAngleDeg: beta2Est,
            flowVelocityMs: flowVelEst,
            kinematicViscosity: kinViscEst,
          });
          stageProfileSource = "parametric";
          chosenChordMm = stageGeneratedProfile.chordAxialMm;
          stageReason = `E${globalStageIdx}: Fallback paramétrico (catálogo inviável) | b=${stageGeneratedProfile.chordAxialMm.toFixed(1)} mm, Z=${stageGeneratedProfile.bladeCountZ}, ζ=${stageGeneratedProfile.estimatedLossZeta.toFixed(3)}`;
          selectionReasons.push(stageReason);
        } else if (rotorRank.winner && rotorRank.winner.rootCode) {
          chosenProfileRef = {
            type: "CUSTOM_COMBO",
            label: `${rotorRank.winner.airfoilCode} / ${rotorRank.winner.rootCode}`,
            airfoilCode: rotorRank.winner.airfoilCode,
            rootCode: rotorRank.winner.rootCode,
            defaultRootAxialWidthMm: rotorRank.winner.rootAxialWidthMm ?? undefined,
          };
          chosenRootWidthMm = rotorRank.winner.rootAxialWidthMm;
          chosenChordMm = rotorRank.winner.chordMm;
          stageReason = `E${globalStageIdx}: ${rotorRank.winner.reason}`;
          selectionReasons.push(stageReason);
          topProfileCandidates.push({
            stage: `E${globalStageIdx}`,
            candidates: rotorRank.topCandidates,
          });
        }
        const statorRank = rankStatorProfileForStage(optCtx, input.catalogAirfoils);
        if (statorRank.winner) {
          selectionReasons.push(`E${globalStageIdx} (est.): ${statorRank.winner.reason}`);
        }
      } else if (profileStrategy === "auto") {
        stageGeneratedProfile = generateParametricProfile({
          componentType: "rotor",
          dMeanM: dmStage,
          bladeHeightM: l2Stage,
          inletAngleDeg: beta1Deg,
          outletAngleDeg: beta2Est,
          flowVelocityMs: flowVelEst,
          kinematicViscosity: kinViscEst,
        });
        stageProfileSource = "parametric";
        chosenChordMm = stageGeneratedProfile.chordAxialMm;
        stageReason = `E${globalStageIdx}: Fallback paramétrico (sem catálogo) | b=${stageGeneratedProfile.chordAxialMm.toFixed(1)} mm, Z=${stageGeneratedProfile.bladeCountZ}, ζ=${stageGeneratedProfile.estimatedLossZeta.toFixed(3)}`;
        selectionReasons.push(stageReason);
      }

      profile_sources.push(stageProfileSource);
      generated_profiles.push(stageGeneratedProfile);
      stageProfileMeta.push({
        stage: `E${globalStageIdx}`,
        profileSource: stageProfileSource,
        reason: stageReason || `E${globalStageIdx}: Catálogo padrão`,
        ...(stageGeneratedProfile ? { generatedProfile: stageGeneratedProfile } : {}),
      });

      const profileSel = chosenProfileRef
        ? {
            profileRef: chosenProfileRef,
            rootAxialWidthMm: chosenRootWidthMm ?? 20,
            chordMm: chosenChordMm,
          }
        : selectPreliminaryProfileForStage({
            stageGlobal: globalStageIdx,
            dmStageM: dmStage,
            l2StageM: l2Stage,
            rpm: input.rpm,
            tempSecC,
            materialId,
            minSafetyFactor,
          });
      if ("warning" in profileSel && profileSel.warning) {
        warnings.push(profileSel.warning);
      }
      profile_ref.push(profileSel.profileRef);
      root_axial_width_mm.push(profileSel.rootAxialWidthMm);
      const alpha1Deg = estimatePreliminaryAlpha1Deg({
        architecture: hasRegulatingFirst && stIdx === 0 ? "curtis_action"
          : architecture === "reaction" ? "reaction" : "action",
        reaction: reactVal,
        uOverC0: uStage / Math.sqrt(2 * dhStageEst),
      });
      // O solver recebe α1 por seção, na mesma ordem das cascatas.
      alpha1_deg.push(alpha1Deg);
      const stator = selectPreliminaryStatorProfileForStage({
        statorProfiles: input.statorProfiles ?? getCatalogSnapshot().airfoils
          .filter(a=>a.componentType==="stator"||a.componentType==="reversor")
          .map(a=>({id:a.id,code:a.code,chord_mm:a.axialChordMm,trailing_edge_mm:a.trailingEdgeMm,
            inlet_angle_deg:a.inletAngleDeg,outlet_angle_deg:a.outletAngleDeg})),
        l2StageM: l2Stage,
        rotorChordMm: profileSel.chordMm,
        alpha1Deg,
      });
      if (stator) assignedStatorStages++;
      const segments = globalStageIdx === 1 ? input.injector_segments : undefined;
      const partial = segments?.length
        ? injectorAdmission(segments, dmStage, input.e_partial_first_stage).e
        : globalStageIdx === 1 ? input.e_partial_first_stage ?? 1 : 1;

      // O diâmetro armazenado em modo colar é Dc, não Dm.
      const dMeanMm = 1000 * (secDiameterMode === "collar" ? dmStage : d_mean_m[stIdx]);
      const pitchToChord = architecture === "reaction" ? 0.65 : 0.70;
      const statorPitch = stator?.pitch_mm != null && Number.isFinite(stator.pitch_mm) && stator.pitch_mm > 0
        ? stator.pitch_mm
        : stator?.chord_mm ? pitchToChord * stator.chord_mm : undefined;
      const nozzleCount = segments?.length
        ? segments.reduce((sum, segment) => sum + segment.nozzle_count, 0)
        : statorPitch && Number.isFinite(partial) && partial > 0
          ? Math.max(1, Math.round((partial * Math.PI * dMeanMm) / statorPitch))
          : undefined;
      cascade.push({
        stator_role: globalStageIdx === 1 &&
          (architecture === "curtis_action" || partial < 1)
          ? "injector_segment"
          : architecture === "reaction" ? "reverser_ring" : "diaphragm",
        stator_profile_code: stageGeneratedStatorProfile ? undefined : stator?.code,
        stator_chord_axial_mm: stageGeneratedStatorProfile?.chordAxialMm ?? stator?.chord_mm ?? undefined,
        trailing_edge_mm: stageGeneratedProfile?.trailingEdgeMm ?? stator?.trailing_edge_mm ?? undefined,
        blade_count_nozzle: stageGeneratedStatorProfile?.bladeCountZ ?? nozzleCount,
        blade_count_rotor:
          stageGeneratedProfile?.bladeCountZ ??
          estimateRotorBladeCount(dMeanMm, profileSel.chordMm, pitchToChord),
        chord_axial_mm: stageGeneratedProfile?.chordAxialMm ?? profileSel.chordMm,
        inlet_blade_angle_deg: stageGeneratedProfile?.inletMetalAngleDeg ?? beta1Deg,
      });
    }

    if (sec.outlet.x !== null && sec.outlet.x < 0.88) {
      warnings.push(
        `[Seção ${secIdx + 1}] Título estimado na saída x = ${sec.outlet.x.toFixed(3)} < 0,88 (risco de erosão por umidade).`
      );
    }

    sections_geometry.push({
      d_mean_m,
      reaction,
      delta_tip_m,
      diameter_mode: input.sectionDiameterModes?.[secIdx] ?? diameterMode,
      profile_ref,
      root_axial_width_mm,
      alpha1_deg,
      cascade,
      profile_sources,
      generated_profiles,
    });
  }

  warnings.push(...stageCountWarnings);
  if (!assignedStatorStages) {
    warnings.push('Nenhum perfil de estator (component_type = "stator" ou "reversor") disponível no catálogo.');
  }

  // 4. Sugestão automática de válvulas (AP e BP)
  let suggestedValves: PreliminaryDesignResult["suggestedValves"];
  let generatedInjectorSegments: InjectorSegment[] | undefined;
  let hpValveCount: number | undefined;
  let hpWeightedDpPct: number | undefined;
  let lpValveCount: number | undefined;
  let lpWeightedDpPct: number | undefined;

  if (input.includeValves !== false) {
    const seatType: SeatType = input.valveSeatType ?? "double";
    const cTarget = input.valveTargetVelocityMs ?? 55;
    const maxDpRel = input.valveMaxDpRel ?? 0.04;
    const zetaOpen = input.valveZetaOpen ?? 3.0;

    const HP_VALVE_FRACTIONS: Record<1 | 2 | 3 | 4, number[]> = {
      1: [1.0],
      2: [0.6, 0.4],
      3: [0.42, 0.43, 0.15],
      4: [0.35, 0.35, 0.15, 0.15],
    };

    const rawCountHP = input.valveCountHP ?? (input.m_dot_in_kg_s <= 25 ? 3 : 4);
    const countHP = Math.min(4, Math.max(1, Math.round(rawCountHP))) as 1 | 2 | 3 | 4;
    const fracsHP = HP_VALVE_FRACTIONS[countHP];

    const e1Cascade = sections_geometry[0]?.cascade?.[0] ?? null;
    const knownNozzlesE1 =
      e1Cascade?.blade_count_nozzle ??
      (input.injector_segments?.reduce((acc, s) => acc + (s.nozzle_count ?? 0), 0) || null);
    const totalNozzlesE1 = Math.max(countHP, Math.round(knownNozzlesE1 ?? countHP * 12));
    const hpNozzleCounts = distributeNozzlesByFractions(totalNozzlesE1, fracsHP);
    if (e1Cascade && knownNozzlesE1 != null) {
      e1Cascade.blade_count_nozzle = totalNozzlesE1;
    }

    const hpValves: ValveSizingResult[] = fracsHP.map((f, idx) => {
      const sized = ValveSizing.size_valve({
        name: `V${idx + 1}`,
        flow_kg_s: input.m_dot_in_kg_s * f,
        P_in_pa: input.P_in_pa,
        T_in_k: input.T_in_k,
        seat_type: seatType,
        c_target_m_s: cTarget,
        max_dp_rel: maxDpRel,
        zeta_open: zetaOpen,
        round_to_mm: 5,
        stroke_margin_factor: 1.15,
      });
      return {
        ...sized,
        recommended_geometry: {
          ...sized.recommended_geometry,
          n_nozzles: hpNozzleCounts[idx],
        },
      };
    });

    generatedInjectorSegments = hpValves.map((v, idx) => ({
      name: v.name,
      nozzle_count: hpNozzleCounts[idx],
      active: true,
    }));

    const hpWeightedDpRel = ValveSizing.weighted_full_open_dp_rel({
      valves: hpValves.map((v) => v.recommended_geometry),
      flows_kg_s: hpValves.map((v) => v.target_flow_kg_s),
      P_in_pa: input.P_in_pa,
      T_in_k: input.T_in_k,
    });

    // Bocal de admissão preliminar (V_lim = 55 m/s)
    const stIn = SteamProperties.from_pt(input.P_in_pa, input.T_in_k);
    const pipeAreaReq = (input.m_dot_in_kg_s * stIn.v) / cTarget;
    const pipeDiamMm = Math.ceil((Math.sqrt((4 * pipeAreaReq) / Math.PI) * 1000) / 10) * 10;
    const hpNozzle = ValveSizing.evaluate_pipe_nozzle({
      name: "Bocal Admissão AP",
      inner_diameter_m: Math.max(pipeDiamMm, 50) / 1000,
      flow_kg_s: input.m_dot_in_kg_s,
      P_pa: input.P_in_pa,
      T_k: input.T_in_k,
      velocity_limit_m_s: cTarget,
    });

    hpValveCount = hpValves.length;
    hpWeightedDpPct = Number((hpWeightedDpRel * 100).toFixed(2));

    let lpGroup: SuggestedValveGroup | undefined;
    if (extractions.length > 0) {
      const totalExtFlow = extractions.reduce((acc, e) => acc + e.mass_flow, 0);
      const bpFlowKgS = Math.max(0, input.m_dot_in_kg_s - totalExtFlow);
      if (bpFlowKgS > 0.05) {
        const bpP = extractions[0].pressure;
        const bpT = cycle.sections[0].outlet.T;
        const lpValves: ValveSizingResult[] = [0.5, 0.5].map((f, idx) =>
          ValveSizing.size_valve({
            name: idx === 0 ? "EXT1_A" : "EXT1_B",
            flow_kg_s: bpFlowKgS * f,
            P_in_pa: bpP,
            T_in_k: bpT,
            seat_type: seatType,
            c_target_m_s: cTarget,
            max_dp_rel: maxDpRel,
            zeta_open: zetaOpen,
            round_to_mm: 5,
            stroke_margin_factor: 1.15,
          })
        );
        const lpWeightedDpRel = ValveSizing.weighted_full_open_dp_rel({
          valves: lpValves.map((v) => v.recommended_geometry),
          flows_kg_s: lpValves.map((v) => v.target_flow_kg_s),
          P_in_pa: bpP,
          T_in_k: bpT,
        });

        // Bocal de admissão BP preliminar (V_lim = cTarget)
        const stBpIn = SteamProperties.from_pt(bpP, bpT);
        const bpPipeAreaReq = (bpFlowKgS * stBpIn.v) / cTarget;
        const bpPipeDiamMm =
          Math.ceil((Math.sqrt((4 * bpPipeAreaReq) / Math.PI) * 1000) / 10) * 10;
        const lpNozzle = ValveSizing.evaluate_pipe_nozzle({
          name: "Bocal Admissão BP",
          inner_diameter_m: Math.max(bpPipeDiamMm, 50) / 1000,
          flow_kg_s: bpFlowKgS,
          P_pa: bpP,
          T_k: bpT,
          velocity_limit_m_s: cTarget,
        });

        lpValveCount = lpValves.length;
        lpWeightedDpPct = Number((lpWeightedDpRel * 100).toFixed(2));
        lpGroup = {
          stageType: "LP",
          P_in_pa: bpP,
          T_in_k: bpT,
          totalFlowKgS: bpFlowKgS,
          valves: lpValves,
          weightedDpRel: lpWeightedDpRel,
          pipeNozzle: lpNozzle,
        };
      }
    }

    suggestedValves = {
      hp: {
        stageType: "HP",
        P_in_pa: input.P_in_pa,
        T_in_k: input.T_in_k,
        totalFlowKgS: input.m_dot_in_kg_s,
        valves: hpValves,
        weightedDpRel: hpWeightedDpRel,
        pipeNozzle: hpNozzle,
      },
      ...(lpGroup ? { lp: lpGroup } : {}),
    };
  }

  const stressStatus: SafetyStatus =
    maxEstimatedStressMPa > governingStressLimitMPa
      ? "fail"
      : maxEstimatedStressMPa > governingStressLimitMPa * 0.85
        ? "warning"
        : "ok";

  return {
    sections_geometry,
    ...(generatedInjectorSegments ? { injector_segments: generatedInjectorSegments } : {}),
    ...(suggestedValves ? { suggestedValves } : {}),
    summary: {
      totalStages: globalStageIdx,
      estimatedPowerMW: Number(cycle.total_internal_power_mw.toFixed(2)),
      uOverC0Target,
      maxEstimatedStressMPa: Number(maxEstimatedStressMPa.toFixed(1)),
      stressLimitMPa: Number(governingStressLimitMPa.toFixed(1)),
      criticalStageLabel,
      bladeMaterialId: materialId,
      stressStatus,
      ...(hpValveCount !== undefined ? { hpValveCount, hpWeightedDpPct } : {}),
      ...(lpValveCount !== undefined ? { lpValveCount, lpWeightedDpPct } : {}),
      stageCountWarnings,
      assignedStatorStages,
      assignedProfileStages: sections_geometry.reduce(
        (acc, s) => acc + (s.profile_ref?.filter(Boolean).length ?? 0),
        0
      ),
      unassignedProfileStages: sections_geometry.reduce(
        (acc, s) => acc + (s.profile_ref?.filter((p) => !p).length ?? 0),
        0
      ),
      ...(selectionReasons.length > 0 ? { selectionReasons } : {}),
      ...(topProfileCandidates.length > 0 ? { topProfileCandidates } : {}),
      profileStrategy,
      ...(stageProfileMeta.length > 0 ? { stageProfileMeta } : {}),
    },
    warnings,
  };
}
