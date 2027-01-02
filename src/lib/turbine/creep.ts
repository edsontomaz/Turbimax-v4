import {
  interpolateMaterialAtTemp,
  MATERIALS,
  type MaterialId,
  type SafetyStatus,
} from "./materials";

export type GoverningStressMode = "yield" | "creep";

export interface CreepRuptureInput {
  materialId: MaterialId;
  tempC: number;
  stressMPa: number;
}

export interface AllowableCreepInput {
  materialId: MaterialId;
  tempC: number;
  /** Vida de projeto [h] (padrão: 100_000 h) */
  designLifeHours?: number;
  /** Fator de segurança por fluência (padrão: 1.5) */
  safetyFactor?: number;
}

export interface GoverningAllowableInput {
  materialId: MaterialId;
  tempC: number;
  stressMPa: number;
  designLifeHours?: number;
  yieldSafetyFactor?: number;
  creepSafetyFactor?: number;
}

export interface GoverningAllowableResult {
  materialId: MaterialId;
  tempC: number;
  designLifeHours: number;
  allowableYieldMPa: number;
  allowableCreepMPa: number | null;
  effectiveAllowableMPa: number;
  governingMode: GoverningStressMode;
  safetyFactor: number;
  ruptureHours: number | null;
  larsonMillerP: number | null;
  lifeFractionPct: number | null;
  status: SafetyStatus;
  warnings: string[];
}

export function interpolateLmpFromStress(
  curve: readonly { stressMPa: number; lmp: number }[],
  stressMPa: number
): number {
  if (curve.length === 0) return 0;
  // Curva ordenada de stressMPa decrescente -> lmp crescente
  if (stressMPa >= curve[0].stressMPa) {
    // Extrapolação log-linear conservadora para tensões altas
    if (curve.length >= 2) {
      const p0 = curve[0];
      const p1 = curve[1];
      const slope =
        (p1.lmp - p0.lmp) / (Math.log10(p1.stressMPa) - Math.log10(p0.stressMPa));
      return p0.lmp + slope * (Math.log10(Math.max(stressMPa, 1)) - Math.log10(p0.stressMPa));
    }
    return curve[0].lmp;
  }
  const last = curve[curve.length - 1];
  if (stressMPa <= last.stressMPa) {
    if (curve.length >= 2) {
      const prev = curve[curve.length - 2];
      const slope =
        (last.lmp - prev.lmp) /
        (Math.log10(last.stressMPa) - Math.log10(prev.stressMPa));
      return (
        last.lmp + slope * (Math.log10(Math.max(stressMPa, 1)) - Math.log10(last.stressMPa))
      );
    }
    return last.lmp;
  }

  for (let i = 0; i < curve.length - 1; i++) {
    const a = curve[i];
    const b = curve[i + 1];
    if (stressMPa <= a.stressMPa && stressMPa >= b.stressMPa) {
      const t =
        (Math.log10(stressMPa) - Math.log10(a.stressMPa)) /
        (Math.log10(b.stressMPa) - Math.log10(a.stressMPa));
      return a.lmp + t * (b.lmp - a.lmp);
    }
  }
  return last.lmp;
}

function interpolateStressFromLmp(
  curve: readonly { stressMPa: number; lmp: number }[],
  lmp: number
): number {
  if (curve.length === 0) return 0;
  if (lmp <= curve[0].lmp) return curve[0].stressMPa;
  const last = curve[curve.length - 1];
  if (lmp >= last.lmp) {
    if (curve.length >= 2) {
      const prev = curve[curve.length - 2];
      const slope =
        (Math.log10(last.stressMPa) - Math.log10(prev.stressMPa)) /
        (last.lmp - prev.lmp);
      return Math.max(10 ** (Math.log10(last.stressMPa) + slope * (lmp - last.lmp)), 5);
    }
    return last.stressMPa;
  }

  for (let i = 0; i < curve.length - 1; i++) {
    const a = curve[i];
    const b = curve[i + 1];
    if (lmp >= a.lmp && lmp <= b.lmp) {
      const t = (lmp - a.lmp) / Math.max(b.lmp - a.lmp, 1e-6);
      const logS =
        Math.log10(a.stressMPa) + t * (Math.log10(b.stressMPa) - Math.log10(a.stressMPa));
      return 10 ** logS;
    }
  }
  return last.stressMPa;
}

/**
 * Estima o tempo até ruptura por fluência t_r [h] via Larson-Miller:
 * P_LM = T_K * (C + log10(t_r)) => log10(t_r) = P_LM / T_K - C.
 */
export function estimateCreepRuptureHours(inp: CreepRuptureInput): number | null {
  const spec = MATERIALS[inp.materialId];
  if (!spec?.creep || inp.stressMPa <= 0) return null;

  const tempK = Math.max(inp.tempC + 273.15, 293.15);
  const lmp = interpolateLmpFromStress(spec.creep.curve, inp.stressMPa);
  const log10Tr = lmp / tempK - spec.creep.lmpConstantC;
  // Limita para evitar overflow numérico em baixas temperaturas
  const clamped = Math.min(Math.max(log10Tr, -3), 12);
  return 10 ** clamped;
}

/**
 * Retorna a tensão admissível por fluência [MPa] para a vida de projeto especificada.
 */
export function computeAllowableCreepStressMPa(
  inp: AllowableCreepInput
): number | null {
  const spec = MATERIALS[inp.materialId];
  if (!spec?.creep) return null;

  const lifeH = Math.max(inp.designLifeHours ?? 100_000, 100);
  const fs = Math.max(inp.safetyFactor ?? 1.5, 1.0);
  const tempK = Math.max(inp.tempC + 273.15, 293.15);
  const lmpTarget = tempK * (spec.creep.lmpConstantC + Math.log10(lifeH));
  // Abaixo da faixa térmica de fluência do material, o regime é governado por escoamento
  if (spec.creep.curve.length > 0 && lmpTarget < spec.creep.curve[0].lmp) {
    return null;
  }
  const ruptureStressMPa = interpolateStressFromLmp(spec.creep.curve, lmpTarget);
  return ruptureStressMPa / fs;
}

/**
 * Avalia governança automática entre escoamento (Rp0,2 / FS_y) e fluência (σ_creep / FS_c).
 */
export function evaluateGoverningAllowable(
  inp: GoverningAllowableInput
): GoverningAllowableResult {
  const designLifeHours = Math.max(inp.designLifeHours ?? 100_000, 100);
  const fsY = Math.max(inp.yieldSafetyFactor ?? 1.5, 1.0);
  const fsC = Math.max(inp.creepSafetyFactor ?? 1.5, 1.0);

  const props = interpolateMaterialAtTemp(inp.materialId, inp.tempC);
  const allowableYieldMPa = props.yieldMPa / fsY;
  const allowableCreepMPa = computeAllowableCreepStressMPa({
    materialId: inp.materialId,
    tempC: inp.tempC,
    designLifeHours,
    safetyFactor: fsC,
  });

  const governingMode: GoverningStressMode =
    allowableCreepMPa !== null && allowableCreepMPa < allowableYieldMPa
      ? "creep"
      : "yield";
  const effectiveAllowableMPa =
    governingMode === "creep" && allowableCreepMPa !== null
      ? allowableCreepMPa
      : allowableYieldMPa;

  const safeStress = Math.max(inp.stressMPa, 1e-6);
  const safetyFactor = effectiveAllowableMPa / safeStress;

  const curve = MATERIALS[inp.materialId]?.creep?.curve;
  const ruptureHours = estimateCreepRuptureHours({
    materialId: inp.materialId,
    tempC: inp.tempC,
    stressMPa: inp.stressMPa,
  });
  const lifeFractionPct =
    ruptureHours !== null && ruptureHours > 0
      ? Math.min((designLifeHours / ruptureHours) * 100, 999.9)
      : null;

  let status: SafetyStatus = "ok";
  if (safetyFactor < 1.0) {
    status = "fail";
  } else if (safetyFactor < 1.25 || (lifeFractionPct !== null && lifeFractionPct > 80)) {
    status = "warning";
  }

  const warnings: string[] = [];
  if (governingMode === "creep") {
    warnings.push(
      `Regime governado por fluência (${inp.tempC.toFixed(0)} °C, vida ${designLifeHours.toLocaleString("pt-BR")} h): σ_adm = ${effectiveAllowableMPa.toFixed(1)} MPa.`
    );
  }
  if (status === "fail") {
    warnings.push(
      `Tensão (${inp.stressMPa.toFixed(1)} MPa) excede o limite admissível (${effectiveAllowableMPa.toFixed(1)} MPa) em ${governingMode === "creep" ? "fluência" : "escoamento"}.`
    );
  }

  return {
    materialId: inp.materialId,
    tempC: inp.tempC,
    designLifeHours,
    allowableYieldMPa,
    allowableCreepMPa,
    effectiveAllowableMPa,
    governingMode,
    safetyFactor,
    ruptureHours,
    larsonMillerP: ruptureHours != null && curve?.length ? interpolateLmpFromStress(curve, inp.stressMPa) : null,
    lifeFractionPct,
    status,
    warnings,
  };
}
