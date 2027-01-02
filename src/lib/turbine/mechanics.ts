import { getAirfoilByCode, getRootByCode, getComboByLabel, type CatalogRoot } from "./catalogRegistry";
import { getFixationTB, type FixationTBSpec } from "./fixations";
import { getFixationHG, type FixationHGSpec } from "./fixationsHG";
import { FIXATION_TB25_32A115, type FixationTB25Spec } from "./fixationsTB25";
import { FIXATION_TB32_36A115, type FixationTB32Spec } from "./fixationsTB32";
import { FIXATION_TB40_50A127, type FixationTB40Spec } from "./fixationsTB40";
import {
  evaluateSafetyFactor,
  MATERIALS,
  type MaterialId,
  type SafetyEvaluation,
} from "./materials";
import { getProfile20R60, type Profile20R60Spec } from "./profiles20R60";
import { PROFILE_20A115 } from "./profiles20A115";
import { PROFILE_25A115 } from "./profiles25A115";
import { PROFILE_32A115 } from "./profiles32A115";
import { PROFILE_36A115 } from "./profiles36A115";
import { getSerieASectionProperties } from "./sectionProperties";

export type StageProfileRef =
  | { type: "TB"; size: number }
  | { type: "20R60"; size: number }
  | { type: "20A115"; size: number; fixationHG: 20 }
  | { type: "25A115"; size: number; fixationHG: 16 | 20 }
  | { type: "32A115"; size: number; fixationHG?: 20; fixationTB25?: 25 }
  | { type: "36A115"; size: number; fixationTB32: 32 }
  | { type: "50A127"; size: number; fixationTB40: 40 }
  | {
      type: "CUSTOM_COMBO";
      label: string;
      airfoilCode: string;
      rootCode: string;
      defaultRootAxialWidthMm?: number;
    };

export interface AirfoilCatalogSummary {
  code: string;
  areaMm2: number;
  weightKgPerM: number;
}

export interface ResolvedStageCatalog {
  airfoil?: AirfoilCatalogSummary;
  root?: CatalogRoot;
  fixationHG?: FixationHGSpec;
  fixationTB?: FixationTBSpec;
  fixationTB25?: FixationTB25Spec;
  fixationTB32?: FixationTB32Spec;
  fixationTB40?: FixationTB40Spec;
  profile20R60?: Profile20R60Spec;
}

const AREA_50A127_MM2 = getSerieASectionProperties("50A127").areaMm2;

const SERIE_A_MAP: Partial<
  Record<"20A115" | "25A115" | "32A115" | "36A115" | "50A127", AirfoilCatalogSummary>
> = {
  "20A115": {
    code: PROFILE_20A115.code,
    areaMm2: PROFILE_20A115.areaMm2,
    weightKgPerM: PROFILE_20A115.weightKgPerM,
  },
  "25A115": {
    code: PROFILE_25A115.code,
    areaMm2: PROFILE_25A115.areaMm2,
    weightKgPerM: PROFILE_25A115.weightKgPerM,
  },
  "32A115": {
    code: PROFILE_32A115.code,
    areaMm2: PROFILE_32A115.areaMm2,
    weightKgPerM: PROFILE_32A115.weightKgPerM,
  },
  "36A115": {
    code: PROFILE_36A115.code,
    areaMm2: PROFILE_36A115.areaMm2,
    weightKgPerM: PROFILE_36A115.weightKgPerM,
  },
  "50A127": {
    code: "50A127",
    areaMm2: AREA_50A127_MM2,
    weightKgPerM: AREA_50A127_MM2 * 1e-6 * 7850,
  },
};

export function resolveStageCatalog(ref?: StageProfileRef | null): ResolvedStageCatalog {
  if (!ref) return {};

  if (ref.type === "TB") {
    return { fixationTB: getFixationTB(ref.size) };
  }
  if (ref.type === "20R60") {
    return { profile20R60: getProfile20R60(ref.size) };
  }
  const custom = ref.type === "CUSTOM_COMBO" ? ref : null;
  const combo = custom ? getComboByLabel(custom.label) : undefined;
  const code = combo?.airfoilCode ?? custom?.airfoilCode ?? ref.type;
  const af = getAirfoilByCode(code);
  let airfoil = SERIE_A_MAP[code as keyof typeof SERIE_A_MAP];
  if (af && af.id > 0) {
    let areaMm2 = af.areaMm2 ?? 0;
    if (!areaMm2 && af.points && af.points.length >= 3) {
      try { areaMm2 = getSerieASectionProperties(code).areaMm2; }
      catch { return {}; }
    }
    const weightKgPerM = af.weightKgPerM ?? areaMm2 * 0.00785;
    if (areaMm2 > 0 && weightKgPerM > 0) airfoil = { code, areaMm2, weightKgPerM };
  }
  const rootCode = combo?.rootCode ?? custom?.rootCode ??
    ("fixationHG" in ref && ref.fixationHG ? "HG-" + ref.fixationHG :
      "fixationTB25" in ref && ref.fixationTB25 ? "TB25-PINHEIRO" :
      "fixationTB32" in ref ? "TB32-PINHEIRO" : "fixationTB40" in ref ? "TB40-PINHEIRO" : "");
  const root = getRootByCode(rootCode);
  const resolved: ResolvedStageCatalog = {airfoil,root};
  const tb = <T extends FixationTB25Spec | FixationTB32Spec | FixationTB40Spec>(spec:T):T =>
    root ? {...spec, topWidthMm:root.topWidthMm, neck1WidthMm:root.neck1WidthMm,
      neck2WidthMm:root.neck2WidthMm ?? spec.neck2WidthMm,totalHeightMm:root.totalHeightMm,
      flankAngleDeg:root.flankAngleDeg ?? spec.flankAngleDeg} : spec;
  if(rootCode==="TB25-PINHEIRO") resolved.fixationTB25=tb(FIXATION_TB25_32A115);
  else if(rootCode==="TB32-PINHEIRO") resolved.fixationTB32=tb(FIXATION_TB32_36A115);
  else if(rootCode==="TB40-PINHEIRO") resolved.fixationTB40=tb(FIXATION_TB40_50A127);
  else if(root?.family==="HG" || rootCode==="HG-16" || rootCode==="HG-20"){
    const hg=getFixationHG(rootCode==="HG-16"?16:20);
    resolved.fixationHG=root?{...hg,baseWidth:root.topWidthMm,neckWidth:root.neck1WidthMm,
      totalHeight:root.totalHeightMm,flankAngleDeg:root.flankAngleDeg ?? hg.flankAngleDeg}:hg;
  }
  return resolved;
}

export interface BladeRootStressInput {
  /** Diâmetro médio do estágio [m] */
  dMeanM: number;
  /** Altura útil da palheta (aerofólio) [m] */
  bladeHeightM: number;
  /** Rotação do rotor [rpm] */
  rpm: number;
  /** Referência selecionada no GeometryEditor */
  profileRef?: StageProfileRef | null;
  /** Largura axial da raiz no disco [mm] (opcional; padrão: baseWidth do HG-20 se omitido) */
  rootAxialWidthMm?: number;
  /** Fator opcional para incluir massa da bandagem/espiga (ex.: 1.0 a 1.15) */
  shroudMassFactor?: number;
}

export interface BladeRootStressResult {
  usedCatalog: boolean;
  airfoilCode?: string;
  fixationCode?: string;
  bladeMassKg: number;
  centrifugalForceN: number;
  /** Tensão nominal de tração na raiz do aerofólio [MPa] */
  airfoilRootStressMPa?: number;
  /** Tensão média de tração no pescoço do pé HG-20 [MPa] */
  neckStressMPa?: number;
}

/**
 * Calcula força centrífuga e tensões nominais usando o catálogo real do estágio.
 * Retorna `null` quando o estágio não possui perfil Série A cadastrado + HG-20.
 */
export function evaluateBladeRootStressFromCatalog(
  input: BladeRootStressInput
): BladeRootStressResult | null {
  const resolved = resolveStageCatalog(input.profileRef);
  if (
    !resolved.airfoil ||
    (!resolved.root && !resolved.fixationHG && !resolved.fixationTB25 && !resolved.fixationTB32 && !resolved.fixationTB40)
  ) {
    return null;
  }

  const omega = (2 * Math.PI * input.rpm) / 60;
  const rMeanM = input.dMeanM / 2;
  const shroudFactor = input.shroudMassFactor ?? 1.0;

  const bladeMassKg =
    resolved.airfoil.weightKgPerM * input.bladeHeightM * shroudFactor;
  const centrifugalForceN = bladeMassKg * omega * omega * rMeanM;
  const airfoilRootStressMPa = centrifugalForceN / resolved.airfoil.areaMm2;

  if (resolved.fixationTB40) {
    const tb40Details = evaluateTB40RootDetails({
      centrifugalForceN,
      tb40: resolved.fixationTB40,
      rootAxialWidthMm: input.rootAxialWidthMm,
    });
    return {
      usedCatalog: true,
      airfoilCode: resolved.airfoil.code,
      fixationCode: "TB40",
      bladeMassKg,
      centrifugalForceN,
      airfoilRootStressMPa,
      neckStressMPa: tb40Details.governingTensileStressMPa,
    };
  }

  if (resolved.fixationTB32) {
    const tb32Details = evaluateTB32RootDetails({
      centrifugalForceN,
      tb32: resolved.fixationTB32,
      rootAxialWidthMm: input.rootAxialWidthMm,
    });
    return {
      usedCatalog: true,
      airfoilCode: resolved.airfoil.code,
      fixationCode: "TB32",
      bladeMassKg,
      centrifugalForceN,
      airfoilRootStressMPa,
      neckStressMPa: tb32Details.governingTensileStressMPa,
    };
  }

  if (resolved.fixationTB25) {
    const tb25Details = evaluateTB25RootDetails({
      centrifugalForceN,
      tb25: resolved.fixationTB25,
      rootAxialWidthMm: input.rootAxialWidthMm,
    });
    return {
      usedCatalog: true,
      airfoilCode: resolved.airfoil.code,
      fixationCode: "TB25",
      bladeMassKg,
      centrifugalForceN,
      airfoilRootStressMPa,
      neckStressMPa: tb25Details.governingTensileStressMPa,
    };
  }

  if (!resolved.fixationHG) {
    const root = resolved.root!;
    const width = input.rootAxialWidthMm ?? root.topWidthMm;
    const neck = Math.min(root.neck1WidthMm,root.neck2WidthMm ?? root.neck1WidthMm);
    if (!(width>0 && neck>0)) return null;
    return {usedCatalog:true,airfoilCode:resolved.airfoil.code,fixationCode:root.code,
      bladeMassKg,centrifugalForceN,airfoilRootStressMPa,neckStressMPa:centrifugalForceN/(width*neck)};
  }
  const hg = resolved.fixationHG;
  const rootAxialWidthMm = input.rootAxialWidthMm ?? hg.baseWidth;
  const neckAreaMm2 = hg.neckWidth * rootAxialWidthMm;
  const neckStressMPa = centrifugalForceN / neckAreaMm2;

  return {
    usedCatalog: true,
    airfoilCode: resolved.airfoil.code,
    fixationCode: resolved.root?.code ?? `HG-${hg.size}`,
    bladeMassKg,
    centrifugalForceN,
    airfoilRootStressMPa,
    neckStressMPa,
  };
}

export interface StageMechanicsResult {
  annular_area_m2: number;
  axial_thrust_kn: number;
  centrifugal_stress_mpa: number;
  taper_unload_factor: number;
  alerts: string[];
}

export interface BalancePistonResult {
  piston_area_m2: number;
  piston_force_kn: number;
  residual_thrust_kn: number;
  leakage_flow_kg_s: number;
  alerts: string[];
}

export class StageMechanics {
  static evaluate_stage(params: {
    mass_flow_kg_s: number;
    rpm: number;
    d_mean_m: number;
    l2_m: number;
    c1_m_s: number;
    alpha1_deg: number;
    c2_m_s: number;
    alpha2_deg: number;
    P1_pa: number;
    P2_pa: number;
    rho_mat_kg_m3?: number;
    area_ratio_tip_root?: number;
    sigma_adm_mpa?: number;
  }): StageMechanicsResult {
    const rho_mat = params.rho_mat_kg_m3 ?? 7800.0;
    const area_ratio = params.area_ratio_tip_root ?? 0.5;
    const sigma_adm = params.sigma_adm_mpa ?? 450.0;

    const n_rps = params.rpm / 60.0;
    const omega = Math.PI * params.d_mean_m * params.l2_m;

    const c1a = params.c1_m_s * Math.sin((params.alpha1_deg * Math.PI) / 180.0);
    const c2a = params.c2_m_s * Math.sin((params.alpha2_deg * Math.PI) / 180.0);
    const Ra_n = params.mass_flow_kg_s * (c1a - c2a) + (params.P1_pa - params.P2_pa) * omega;

    const inv_k = 0.35 + 0.65 * Math.max(Math.min(area_ratio, 1.0), 0.1);
    const k_razgr = 1.0 / inv_k;

    const sigma_pa = (2.0 / k_razgr) * rho_mat * Math.PI * n_rps * n_rps * omega;
    const sigma_mpa = sigma_pa / 1e6;

    const alerts: string[] = [];
    if (sigma_mpa > sigma_adm) {
      alerts.push(
        `Tensão centrífuga na raiz (${sigma_mpa.toFixed(1)} MPa) excede limite admissível (${sigma_adm.toFixed(0)} MPa).`
      );
    }

    return {
      annular_area_m2: omega,
      axial_thrust_kn: Ra_n / 1e3,
      centrifugal_stress_mpa: sigma_mpa,
      taper_unload_factor: k_razgr,
      alerts,
    };
  }

  static evaluate_balance_piston(params: {
    total_stage_thrust_kn: number;
    P_high_pa: number;
    v_high_m3_kg: number;
    P_low_pa: number;
    d_piston_m: number;
    d_shaft_m: number;
    n_teeth?: number;
    radial_clearance_m?: number;
    mu_seal?: number;
    max_bearing_thrust_kn?: number;
  }): BalancePistonResult {
    const n_teeth = params.n_teeth ?? 24;
    const radial_clearance = params.radial_clearance_m ?? 0.0005;
    const mu_seal = params.mu_seal ?? 0.7;
    const max_bearing = params.max_bearing_thrust_kn ?? 120.0;

    if (params.d_piston_m <= params.d_shaft_m) {
      throw new Error("d_piston_m deve ser maior que d_shaft_m.");
    }
    if (params.P_high_pa <= params.P_low_pa) {
      throw new Error("P_high_pa deve ser maior que P_low_pa.");
    }

    const area_piston =
      0.25 * Math.PI * (params.d_piston_m * params.d_piston_m - params.d_shaft_m * params.d_shaft_m);
    const piston_force_kn = ((params.P_high_pa - params.P_low_pa) * area_piston) / 1e3;
    const residual_thrust_kn = params.total_stage_thrust_kn - piston_force_kn;

    const F_seal = Math.PI * params.d_piston_m * radial_clearance;
    const leakage =
      mu_seal *
      F_seal *
      Math.sqrt(
        (params.P_high_pa * params.P_high_pa - params.P_low_pa * params.P_low_pa) /
          (Math.max(n_teeth, 1) * params.P_high_pa * params.v_high_m3_kg)
      );

    const alerts: string[] = [];
    if (Math.abs(residual_thrust_kn) > max_bearing) {
      alerts.push(
        `Empuxo residual no mancal de escora (${residual_thrust_kn.toFixed(1)} kN) excede o limite (${max_bearing.toFixed(0)} kN).`
      );
    }
    if (residual_thrust_kn < 0) {
      alerts.push(
        `Empuxo residual negativo (${residual_thrust_kn.toFixed(1)} kN): pistão superdimensionado (inversão de carga no mancal de escora).`
      );
    }

    return {
      piston_area_m2: area_piston,
      piston_force_kn,
      residual_thrust_kn,
      leakage_flow_kg_s: leakage,
      alerts,
    };
  }

  static drum_step_thrust_kn(
    d_from_m: number,
    d_to_m: number,
    P_step_pa: number,
    P_ref_pa: number = 0.0
  ): number {
    const area = 0.25 * Math.PI * (d_to_m * d_to_m - d_from_m * d_from_m);
    return (area * (P_step_pa - P_ref_pa)) / 1e3;
  }
}

export interface StageAeroForcesInput {
  /** Vazão mássica no estágio [kg/s] */
  massFlowKgS: number;
  /** Velocidade absoluta na saída do bocal [m/s] e ângulo alpha1 [deg] */
  c1MS: number;
  alpha1Deg: number;
  /** Velocidade absoluta na saída da palheta móvel [m/s] e ângulo alpha2 [deg] */
  c2MS: number;
  alpha2Deg: number;
  /** Pressões estáticas na entrada e saída do rotor [Pa] */
  p1StaticPa: number;
  p2StaticPa: number;
  /** Área anular média do canal do rotor [m²] */
  annulusAreaM2: number;
  /** Número de palhetas móveis do estágio */
  bladeCount?: number;
}

export interface StageAeroForcesResult {
  tangentialTotalN: number;
  axialMomentumN: number;
  axialPressureN: number;
  axialTotalN: number;
  tangentialPerBladeN?: number;
  axialPerBladeN?: number;
}

export function computeStageAeroForces(
  input: StageAeroForcesInput
): StageAeroForcesResult {
  const a1 = (input.alpha1Deg * Math.PI) / 180;
  const a2 = (input.alpha2Deg * Math.PI) / 180;

  const tangentialTotalN =
    input.massFlowKgS * (input.c1MS * Math.cos(a1) + input.c2MS * Math.cos(a2));

  const axialMomentumN =
    input.massFlowKgS * (input.c1MS * Math.sin(a1) - input.c2MS * Math.sin(a2));
  const axialPressureN = (input.p1StaticPa - input.p2StaticPa) * input.annulusAreaM2;
  const axialTotalN = axialMomentumN + axialPressureN;

  return {
    tangentialTotalN,
    axialMomentumN,
    axialPressureN,
    axialTotalN,
    ...(input.bladeCount && input.bladeCount > 0
      ? {
          tangentialPerBladeN: tangentialTotalN / input.bladeCount,
          axialPerBladeN: axialTotalN / input.bladeCount,
        }
      : {}),
  };
}

export interface BalancePistonInput {
  /** Diâmetro do pistão de equilíbrio [m] */
  diameterM: number;
  /** Pressão a montante do pistão [Pa] */
  pHighPa: number;
  /** Pressão a jusante / descarga do pistão [Pa] */
  pLowPa: number;
  /** Diâmetro do eixo no mesmo lado [m] (padrão: 0 se já considerar área líquida) */
  shaftDiameterM?: number;
}

export interface DrumStepInput {
  label?: string;
  /** Diâmetro maior [m] */
  dOuterM: number;
  /** Diâmetro menor [m] */
  dInnerM: number;
  /** Pressão na face [Pa] (sinal + se empurra no sentido do escape) */
  pressurePa: number;
  direction?: 1 | -1;
}

export interface AxialThrustResult {
  stagesAxialThrustN: number;
  drumStepsThrustN?: number;
  balancePistonForceN: number;
  netThrustN: number;
  utilizationPct?: number;
  status?: "ok" | "warning" | "fail";
}

export function thrustStatusFor(utilizationPct: number) {
  return utilizationPct <= 70 ? "ok" : utilizationPct <= 100 ? "warning" : "fail";
}

export function thrustAdjustment(netThrustN: number, capacityN?: number) {
  if (!capacityN || capacityN <= 0 || !Number.isFinite(capacityN) || !Number.isFinite(netThrustN)) return null;
  if (thrustStatusFor(Math.abs(netThrustN) / capacityN * 100) === "ok") return null;
  const loadKN = Math.abs(netThrustN) / 1000;
  const targetThrustKN = 0.65 * capacityN / 1000;
  const extraPistonKN = loadKN - targetThrustKN;
  return {
    targetThrustKN, extraPistonKN, suggestedBearingKN: loadKN / 0.65,
    pistonDeltaKN: -Math.sign(netThrustN) * extraPistonKN,
  };
}

export function computeNetAxialThrust(params: {
  stageAxialForcesN: number[];
  drumSteps?: DrumStepInput[];
  balancePiston?: BalancePistonInput;
  /** Capacidade máxima do mancal axial [N] */
  bearingMaxThrustN?: number;
}): AxialThrustResult {
  const stagesAxialThrustN = params.stageAxialForcesN.reduce((a, b) => a + b, 0);

  let drumStepsThrustN = 0;
  const hasDrumSteps = Array.isArray(params.drumSteps) && params.drumSteps.length > 0;
  if (hasDrumSteps) {
    for (const step of params.drumSteps!) {
      const dir = step.direction ?? 1;
      const areaM2 = (Math.PI / 4) * (step.dOuterM ** 2 - step.dInnerM ** 2);
      drumStepsThrustN += dir * step.pressurePa * areaM2;
    }
  }

  let balancePistonForceN = 0;
  if (params.balancePiston) {
    const { diameterM, pHighPa, pLowPa, shaftDiameterM = 0 } = params.balancePiston;
    const areaM2 = (Math.PI / 4) * (diameterM ** 2 - shaftDiameterM ** 2);
    balancePistonForceN = -(pHighPa - pLowPa) * areaM2;
  }

  const netThrustN = stagesAxialThrustN + drumStepsThrustN + balancePistonForceN;

  if (!params.bearingMaxThrustN || params.bearingMaxThrustN <= 0) {
    return {
      stagesAxialThrustN,
      ...(hasDrumSteps ? { drumStepsThrustN } : {}),
      balancePistonForceN,
      netThrustN,
    };
  }

  const utilizationPct = (Math.abs(netThrustN) / params.bearingMaxThrustN) * 100;
  const status = thrustStatusFor(utilizationPct);

  return {
    stagesAxialThrustN,
    ...(hasDrumSteps ? { drumStepsThrustN } : {}),
    balancePistonForceN,
    netThrustN,
    utilizationPct,
    status,
  };
}

export interface ShaftTorsionResult {
  shaftDiameterMm?: number;
  torqueNm: number;
  nominalShearMPa: number;
  peakShearMPa: number;
}

export function computeShaftTorsion(params: {
  powerWatts: number;
  rpm: number;
  shaftDiameterMm: number;
  /** Fator de concentração de tensão no filete/chaveta (padrão: 1.0) */
  kt?: number;
}): ShaftTorsionResult {
  const omega = (2 * Math.PI * params.rpm) / 60;
  const torqueNm = params.powerWatts / Math.max(omega, 1e-9);
  const torqueNmm = torqueNm * 1000;
  const wpMm3 = (Math.PI * params.shaftDiameterMm ** 3) / 16;
  const nominalShearMPa = torqueNmm / wpMm3;
  const peakShearMPa = nominalShearMPa * (params.kt ?? 1.0);

  return { torqueNm, nominalShearMPa, peakShearMPa, shaftDiameterMm: params.shaftDiameterMm };
}

// Solid shaft, unchanged torque, material, temperature and stress concentration.
export function torsionAdjustment(factor: number, diameterMm?: number, target = 1.5) {
  if (!(factor > 0 && factor < target && Number.isFinite(target))) return null;
  const ratio = target / factor;
  if (!Number.isFinite(ratio * 100)) return null;
  const scale = Math.cbrt(ratio);
  return {
    target, excessPct: (ratio - 1) * 100, increasePct: (scale - 1) * 100,
    minimumDiameterMm: diameterMm && diameterMm > 0 && Number.isFinite(diameterMm * scale)
      ? diameterMm * scale : null,
  };
}

export interface RootBearingShearResult {
  fixationCode: string;
  neckStressMPa: number;
  bearingStressMPa: number;
  shearStressMPa: number;
}

export function evaluateHG20RootDetails(params: {
  centrifugalForceN: number;
  hg: FixationHGSpec;
  rootAxialWidthMm?: number;
}): RootBearingShearResult {
  const axialMm = params.rootAxialWidthMm ?? params.hg.baseWidth;
  const neckAreaMm2 = params.hg.neckWidth * axialMm;
  const singleShoulderWidthMm = (params.hg.baseWidth - params.hg.neckWidth) / 2;
  const totalBearingAreaMm2 = 2 * singleShoulderWidthMm * axialMm;
  const shearHeightMm = Math.max(params.hg.lowerHeight - params.hg.chamferHeight, 1);
  const totalShearAreaMm2 = 2 * shearHeightMm * axialMm;

  return {
    fixationCode: `HG-${params.hg.size}`,
    neckStressMPa: params.centrifugalForceN / neckAreaMm2,
    bearingStressMPa: params.centrifugalForceN / totalBearingAreaMm2,
    shearStressMPa: params.centrifugalForceN / totalShearAreaMm2,
  };
}

export function evaluateTBRootDetails(params: {
  centrifugalForceN: number;
  tb: FixationTBSpec;
  rootAxialWidthMm?: number;
}): RootBearingShearResult {
  const axialMm = params.rootAxialWidthMm ?? params.tb.L1;
  const neckAreaMm2 = params.tb.B1 * axialMm;
  const totalBearingAreaMm2 = Math.max(params.tb.B2 - params.tb.B1, 0.5) * axialMm;
  const totalShearAreaMm2 = 2 * params.tb.L2 * axialMm;

  return {
    fixationCode: `TB${params.tb.size}`,
    neckStressMPa: params.centrifugalForceN / neckAreaMm2,
    bearingStressMPa: params.centrifugalForceN / totalBearingAreaMm2,
    shearStressMPa: params.centrifugalForceN / totalShearAreaMm2,
  };
}

export interface TB25RootDetailsResult {
  fixationCode: "TB25";
  /** Tensão de tração no pescoço superior (100% de Fc) [MPa] */
  neck1StressMPa: number;
  /** Tensão de tração no pescoço inferior (50% de Fc) [MPa] */
  neck2StressMPa: number;
  /** Tensão média de esmagamento nos 2 pares de ombros a 14° [MPa] */
  bearingStressMPa: number;
  /** Tensão média de cisalhamento nos 2 pares de dentes [MPa] */
  shearStressMPa: number;
  /** Maior tensão de tração governante [MPa] */
  governingTensileStressMPa: number;
}

export function evaluateTB25RootDetails(params: {
  centrifugalForceN: number;
  tb25: FixationTB25Spec;
  /** Largura axial da raiz no disco [mm] (não cotada nesta vista frontal) */
  rootAxialWidthMm?: number;
}): TB25RootDetailsResult {
  const { centrifugalForceN, tb25 } = params;
  const axialMm = params.rootAxialWidthMm ?? tb25.topWidthMm;

  const neck1AreaMm2 = tb25.neck1WidthMm * axialMm;
  const neck2AreaMm2 = tb25.neck2WidthMm * axialMm;

  const neck1StressMPa = centrifugalForceN / neck1AreaMm2;
  const neck2StressMPa = (0.5 * centrifugalForceN) / neck2AreaMm2;

  const shoulder1PerSideMm = (tb25.topWidthMm - tb25.neck1WidthMm) / 2;
  const shoulder2PerSideMm = (tb25.tooth2OuterWidthMm - tb25.neck2WidthMm) / 2;
  const cosFlank = Math.cos((tb25.flankAngleDeg * Math.PI) / 180);

  const totalBearingAreaMm2 =
    2 * ((shoulder1PerSideMm + shoulder2PerSideMm) / cosFlank) * axialMm;
  const bearingStressMPa = centrifugalForceN / totalBearingAreaMm2;

  const totalShearAreaMm2 = 4 * tb25.toothThicknessMm * axialMm;
  const shearStressMPa = centrifugalForceN / totalShearAreaMm2;

  return {
    fixationCode: "TB25",
    neck1StressMPa,
    neck2StressMPa,
    bearingStressMPa,
    shearStressMPa,
    governingTensileStressMPa: Math.max(neck1StressMPa, neck2StressMPa),
  };
}

export interface TB32RootDetailsResult {
  fixationCode: "TB32";
  /** Tensão de tração no pescoço superior (100% de Fc) [MPa] */
  neck1StressMPa: number;
  /** Tensão de tração no pescoço inferior (50% de Fc) [MPa] */
  neck2StressMPa: number;
  /** Tensão média de esmagamento nos 2 pares de ombros a 14° [MPa] */
  bearingStressMPa: number;
  /** Tensão média de cisalhamento nos 2 pares de dentes [MPa] */
  shearStressMPa: number;
  /** Maior tensão de tração governante [MPa] */
  governingTensileStressMPa: number;
}

export function evaluateTB32RootDetails(params: {
  centrifugalForceN: number;
  tb32: FixationTB32Spec;
  rootAxialWidthMm?: number;
}): TB32RootDetailsResult {
  const { centrifugalForceN, tb32 } = params;
  const axialMm = params.rootAxialWidthMm ?? tb32.topWidthMm; // fallback: 32 mm

  const neck1AreaMm2 = tb32.neck1WidthMm * axialMm;
  const neck2AreaMm2 = tb32.neck2WidthMm * axialMm;

  const neck1StressMPa = centrifugalForceN / neck1AreaMm2;
  const neck2StressMPa = (0.5 * centrifugalForceN) / neck2AreaMm2;

  const shoulder1PerSideMm = (tb32.topWidthMm - tb32.neck1WidthMm) / 2;
  const shoulder2PerSideMm = (tb32.tooth2OuterWidthMm - tb32.neck2WidthMm) / 2;
  const cosFlank = Math.cos((tb32.flankAngleDeg * Math.PI) / 180);

  const totalBearingAreaMm2 =
    2 * ((shoulder1PerSideMm + shoulder2PerSideMm) / cosFlank) * axialMm;
  const bearingStressMPa = centrifugalForceN / totalBearingAreaMm2;

  const totalShearAreaMm2 = 4 * tb32.toothThicknessMm * axialMm;
  const shearStressMPa = centrifugalForceN / totalShearAreaMm2;

  return {
    fixationCode: "TB32",
    neck1StressMPa,
    neck2StressMPa,
    bearingStressMPa,
    shearStressMPa,
    governingTensileStressMPa: Math.max(neck1StressMPa, neck2StressMPa),
  };
}

export interface TB40RootDetailsResult {
  fixationCode: "TB40";
  /** Tensão de tração no pescoço superior (100% de Fc) [MPa] */
  neck1StressMPa: number;
  /** Tensão de tração no pescoço inferior (50% de Fc) [MPa] */
  neck2StressMPa: number;
  /** Tensão média de esmagamento nos 2 pares de ombros a 14° [MPa] */
  bearingStressMPa: number;
  /** Tensão média de cisalhamento nos 2 pares de dentes [MPa] */
  shearStressMPa: number;
  /** Maior tensão de tração governante [MPa] */
  governingTensileStressMPa: number;
}

export function evaluateTB40RootDetails(params: {
  centrifugalForceN: number;
  tb40: FixationTB40Spec;
  rootAxialWidthMm?: number;
}): TB40RootDetailsResult {
  const { centrifugalForceN, tb40 } = params;
  const axialMm = params.rootAxialWidthMm ?? tb40.topWidthMm; // fallback: 40 mm

  const neck1AreaMm2 = tb40.neck1WidthMm * axialMm;
  const neck2AreaMm2 = tb40.neck2WidthMm * axialMm;

  const neck1StressMPa = centrifugalForceN / neck1AreaMm2;
  const neck2StressMPa = (0.5 * centrifugalForceN) / neck2AreaMm2;

  const shoulder1PerSideMm = (tb40.topWidthMm - tb40.neck1WidthMm) / 2;
  const shoulder2PerSideMm = (tb40.tooth2OuterWidthMm - tb40.neck2WidthMm) / 2;
  const cosFlank = Math.cos((tb40.flankAngleDeg * Math.PI) / 180);

  const totalBearingAreaMm2 =
    2 * ((shoulder1PerSideMm + shoulder2PerSideMm) / cosFlank) * axialMm;
  const bearingStressMPa = centrifugalForceN / totalBearingAreaMm2;

  const totalShearAreaMm2 = 4 * tb40.toothThicknessMm * axialMm;
  const shearStressMPa = centrifugalForceN / totalShearAreaMm2;

  return {
    fixationCode: "TB40",
    neck1StressMPa,
    neck2StressMPa,
    bearingStressMPa,
    shearStressMPa,
    governingTensileStressMPa: Math.max(neck1StressMPa, neck2StressMPa),
  };
}


export interface ShroudSpec {
  thickness_mm: number;
  width_mm: number;
  density_kg_m3?: number;
  n_tenons_per_blade?: number;
  tenon_diameter_mm?: number;
  pitch_mm?: number;
}

export interface ShroudStressResult {
  shroudMassKg: number;
  shroudCentrifugalForceN: number;
  tenonShearStressMPa?: number;
  tenonSafety?: SafetyEvaluation;
}

/**
 * Calcula a massa real da bandagem (shroud) por palheta, a força centrífuga no raio da ponta
 * (r_tip = r_m + l_2/2) e a tensão de cisalhamento nas espigas/rebites (quando tenon_diameter_mm é informado).
 */
export function evaluateShroudStress(params: {
  shroud: ShroudSpec;
  dMeanM: number;
  bladeHeightM: number;
  rpm: number;
  materialId?: MaterialId;
  tempC?: number;
  defaultPitchMm?: number;
}): ShroudStressResult {
  const { shroud, dMeanM, bladeHeightM, rpm } = params;
  const matId: MaterialId = params.materialId ?? "X20CrMo13";
  const rho = shroud.density_kg_m3 ?? MATERIALS[matId]?.densityKgM3 ?? 7800;
  const pitchMm = shroud.pitch_mm ?? params.defaultPitchMm ?? 25.0;

  const tM = Math.max(shroud.thickness_mm, 0) / 1000.0;
  const wM = Math.max(shroud.width_mm, 0) / 1000.0;
  const pM = Math.max(pitchMm, 0) / 1000.0;

  const shroudMassKg = rho * tM * wM * pM;
  const omega = (2 * Math.PI * rpm) / 60.0;
  const rTipM = dMeanM / 2.0 + bladeHeightM / 2.0;
  const shroudCentrifugalForceN = shroudMassKg * omega * omega * rTipM;

  let tenonShearStressMPa: number | undefined;
  let tenonSafety: SafetyEvaluation | undefined;

  if (shroud.tenon_diameter_mm != null && shroud.tenon_diameter_mm > 0) {
    const nTenons = Math.max(shroud.n_tenons_per_blade ?? 1, 1);
    const tenonAreaMm2 = nTenons * (Math.PI * shroud.tenon_diameter_mm * shroud.tenon_diameter_mm) / 4.0;
    tenonShearStressMPa = shroudCentrifugalForceN / Math.max(tenonAreaMm2, 1e-6);
    tenonSafety = evaluateSafetyFactor({
      materialId: matId,
      tempC: params.tempC ?? 350,
      stressMPa: tenonShearStressMPa,
      mode: "shear",
    });
  }

  return {
    shroudMassKg,
    shroudCentrifugalForceN,
    tenonShearStressMPa,
    tenonSafety,
  };
}

export interface RotorInertiaStageInput {
  dMeanM: number;
  bladeHeightM: number;
  axialPosM: number;
  diskMassKg?: number;
}

export function equivalentRotorDisk(st: RotorInertiaStageInput, dShaft: number, rho = 7850) {
  const rOuter = Math.max(st.dMeanM / 2.0, dShaft / 2.0);
  const diskMass =
    st.diskMassKg ??
    rho * Math.PI * Math.max(rOuter * rOuter - Math.pow(dShaft / 2.0, 2), 0.001) * Math.max(st.bladeHeightM * 0.35, 0.025);
  const diskJ = 0.5 * diskMass * (rOuter * rOuter + Math.pow(dShaft / 2.0, 2));

  return { diskMass, diskJ };
}

export interface RotorInertiaInput {
  bearingSpanM: number;
  shaftDiameterM: number;
  densityKgM3?: number;
  stages: RotorInertiaStageInput[];
}

export interface RotorInertiaResult {
  rotorMassKg: number;
  cgAxialMm: number;
  polarInertiaKgM2: number;
  /** GD² = 4 * J [kg·m²] */
  gd2KgM2: number;
}

/**
 * Calcula massa total estimada do rotor (eixo + discos/estágios),
 * centro de gravidade axial (mm), momento de inércia polar J (kg·m²) e GD² = 4·J.
 */
export function computeRotorInertia(inp: RotorInertiaInput): RotorInertiaResult {
  const rho = inp.densityKgM3 ?? 7850;
  const L = Math.max(inp.bearingSpanM, 0.05);
  const dShaft = Math.max(inp.shaftDiameterM, 0.02);

  const shaftMassKg = rho * ((Math.PI * dShaft * dShaft) / 4.0) * L;
  const shaftJ = 0.5 * shaftMassKg * Math.pow(dShaft / 2.0, 2);

  let totalMassKg = shaftMassKg;
  let momentAxialKgM = shaftMassKg * (L / 2.0);
  let totalJ = shaftJ;

  for (const st of inp.stages) {
    const { diskMass, diskJ } = equivalentRotorDisk(st, dShaft, rho);
    totalMassKg += diskMass;
    momentAxialKgM += diskMass * st.axialPosM;
    totalJ += diskJ;
  }

  const cgAxialMm = (momentAxialKgM / Math.max(totalMassKg, 1e-6)) * 1000.0;
  const gd2KgM2 = 4.0 * totalJ;

  return {
    rotorMassKg: totalMassKg,
    cgAxialMm,
    polarInertiaKgM2: totalJ,
    gd2KgM2,
  };
}

export interface AxialThrustSuggestion {
  utilizationPct: number;
  targetThrustKN: number;
  extraPistonKN: number;
  suggestedBearingKN: number;
  message: string;
}

export function computeAxialThrustSuggestion(params: {
  netThrustKN: number;
  thrustCapacityKN: number;
  targetUtilizationPct?: number;
}): AxialThrustSuggestion | null {
  const { netThrustKN, thrustCapacityKN, targetUtilizationPct = 65 } = params;
  if (
    !Number.isFinite(netThrustKN) ||
    !Number.isFinite(thrustCapacityKN) ||
    thrustCapacityKN <= 0 ||
    !Number.isFinite(targetUtilizationPct) ||
    targetUtilizationPct <= 0
  ) {
    return null;
  }

  const absNet = Math.abs(netThrustKN);
  const utilizationPct = (absNet / thrustCapacityKN) * 100;
  if (utilizationPct <= 70) {
    return null;
  }

  const targetThrustKN = (targetUtilizationPct / 100) * thrustCapacityKN;
  const extraPistonKN = Math.max(0, absNet - targetThrustKN);
  const suggestedBearingKN = absNet / (targetUtilizationPct / 100);

  const fmtExtra = extraPistonKN.toFixed(1).replace(".", ",");
  const fmtBearing = Math.ceil(suggestedBearingKN).toFixed(0);
  const message = `Sugestão: aumentar compensação do pistão (AK) em ~${fmtExtra} kN (meta ${targetUtilizationPct.toFixed(0)}%) ou elevar capacidade do mancal para ≥ ${fmtBearing} kN.`;

  return {
    utilizationPct,
    targetThrustKN,
    extraPistonKN,
    suggestedBearingKN,
    message,
  };
}

export interface ShaftTorsionSuggestion {
  diameterIncreasePct: number;
  suggestedDiameterMm: number | null;
  message: string;
}

export function computeShaftTorsionSuggestion(params: {
  safetyFactor: number;
  targetSafetyFactor?: number;
  currentDiameterMm?: number;
}): ShaftTorsionSuggestion | null {
  const { safetyFactor, targetSafetyFactor = 2.0, currentDiameterMm } = params;
  if (
    !Number.isFinite(safetyFactor) ||
    safetyFactor <= 0 ||
    !Number.isFinite(targetSafetyFactor) ||
    targetSafetyFactor <= 0 ||
    safetyFactor >= targetSafetyFactor
  ) {
    return null;
  }

  const ratio = Math.cbrt(targetSafetyFactor / safetyFactor);
  const diameterIncreasePct = (ratio - 1) * 100;
  const suggestedDiameterMm =
    currentDiameterMm != null && Number.isFinite(currentDiameterMm) && currentDiameterMm > 0
      ? currentDiameterMm * ratio
      : null;

  const fmtPct = diameterIncreasePct.toFixed(1).replace(".", ",");
  const fmtTarget = targetSafetyFactor.toFixed(1).replace(".", ",");
  const diamHint =
    suggestedDiameterMm != null ? ` (para ~${Math.ceil(suggestedDiameterMm)} mm)` : "";
  const message = `Sugestão: elevar Ø do eixo em ~${fmtPct}%${diamHint} ou revisar material/forjado para atingir FS ≥ ${fmtTarget}.`;

  return {
    diameterIncreasePct,
    suggestedDiameterMm,
    message,
  };
}

export interface BladeRootStressSuggestion {
  requiredStrengthIncreasePct: number;
  dominantComponent: "centrifugal" | "bending" | "mixed";
  estimatedRootWidthIncreasePct: number | null;
  message: string;
}

export function computeBladeRootStressSuggestion(params: {
  safetyFactor: number;
  targetSafetyFactor?: number;
  combinedStressMPa?: number;
  allowableStressMPa?: number;
  centrifugalStressMPa?: number;
  bendingStressMPa?: number;
  rootAxialWidthMm?: number;
  profileLabel?: string;
  status?: "ok" | "warning" | "fail";
}): BladeRootStressSuggestion | null {
  const {
    safetyFactor,
    targetSafetyFactor = 1.5,
    centrifugalStressMPa = 0,
    bendingStressMPa = 0,
    rootAxialWidthMm,
    profileLabel,
    status,
  } = params;

  if (
    status === "ok" ||
    !Number.isFinite(safetyFactor) ||
    safetyFactor <= 0 ||
    !Number.isFinite(targetSafetyFactor) ||
    targetSafetyFactor <= 0 ||
    safetyFactor >= targetSafetyFactor
  ) {
    return null;
  }

  const ratio = targetSafetyFactor / safetyFactor;
  const requiredStrengthIncreasePct = (ratio - 1) * 100;
  const cf = Math.max(0, Number.isFinite(centrifugalStressMPa) ? centrifugalStressMPa : 0);
  const bend = Math.max(0, Number.isFinite(bendingStressMPa) ? bendingStressMPa : 0);
  const total = cf + bend;

  let dominantComponent: "centrifugal" | "bending" | "mixed" = "mixed";
  if (total > 0) {
    const cfShare = cf / total;
    const bendShare = bend / total;
    if (cfShare >= 0.65) dominantComponent = "centrifugal";
    else if (bendShare >= 0.65) dominantComponent = "bending";
  }

  // Para flexão dominante W ∝ b² (ou A ∝ b para tração): estimativa preliminar de aumento de largura axial
  const estimatedRootWidthIncreasePct =
    bend > 0
      ? dominantComponent === "bending"
        ? (Math.sqrt(ratio) - 1) * 100
        : requiredStrengthIncreasePct
      : null;

  const fmtReq = requiredStrengthIncreasePct.toFixed(1).replace(".", ",");
  const fmtTarget = targetSafetyFactor.toFixed(1).replace(".", ",");
  const isHG = profileLabel?.toUpperCase().includes("HG");
  const rootHint = isHG ? " (ex.: migrar HG → TB)" : "";

  let actionDetail: string;
  if (dominantComponent === "centrifugal") {
    actionDetail = `predomínio centrífugo — reduzir altura/massa da palheta, elevar resistência do material em ~${fmtReq}% ou adotar pé mais robusto${rootHint}`;
  } else if (dominantComponent === "bending") {
    const widthHint =
      estimatedRootWidthIncreasePct != null
        ? rootAxialWidthMm != null && rootAxialWidthMm > 0
          ? `aumentar largura axial/corda em ~${estimatedRootWidthIncreasePct.toFixed(1).replace(".", ",")}% (para ~${Math.ceil(rootAxialWidthMm * (1 + estimatedRootWidthIncreasePct / 100))} mm)`
          : `aumentar largura axial/corda em ~${estimatedRootWidthIncreasePct.toFixed(1).replace(".", ",")}%`
        : `elevar seção resistente`;
    actionDetail = `predomínio de flexão — ${widthHint} ou adotar perfil/pé de porte superior${rootHint}`;
  } else {
    actionDetail = `esforço combinado (centrífuga + flexão) — reduzir tensão equivalente em ~${fmtReq}% via perfil/pé maior${rootHint} ou material superior`;
  }

  const message = `Sugestão (FS ≥ ${fmtTarget}): ${actionDetail}.`;

  return {
    requiredStrengthIncreasePct,
    dominantComponent,
    estimatedRootWidthIncreasePct,
    message,
  };
}
