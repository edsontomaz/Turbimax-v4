import {
  interpolateMaterialAtTemp,
  type MaterialId,
  type SafetyStatus,
} from "./materials";

export interface GoodmanFatigueInput {
  /** Tensão média estática σ_m [MPa] (centrífuga + flexão estática na raiz) */
  steadyStressMPa: number;
  /** Tensão de flexão aerodinâmica σ_b [MPa] */
  bendingStressMPa: number;
  /** Fator dinâmico de estímulo S (padrão: 0.15 fora de ressonância; maior em cruzamento crítico) */
  stimulusFactor?: number;
  materialId: MaterialId;
  tempC: number;
  /** Razão de limite de fadiga σ_e / Rm(T) na ausência de curva S-N específica (padrão: 0.42) */
  enduranceLimitRatio?: number;
}

export interface GoodmanFatigueResult {
  meanStressMPa: number;
  alternatingStressMPa: number;
  enduranceLimitMPa: number;
  ultimateMPa: number;
  goodmanSafetyFactor: number;
  status: SafetyStatus;
}

/**
 * Avalia margem à fadiga de alto ciclo (HCF) pelo critério de Goodman modificado:
 * 1 / n_f = (σ_a / σ_e) + (σ_m / R_m(T)), com σ_a = S * σ_b.
 */
export function evaluateGoodmanFatigue(
  inp: GoodmanFatigueInput
): GoodmanFatigueResult {
  const S = Math.max(inp.stimulusFactor ?? 0.15, 0.01);
  const ratio = Math.min(Math.max(inp.enduranceLimitRatio ?? 0.42, 0.15), 0.6);

  const props = interpolateMaterialAtTemp(inp.materialId, inp.tempC);
  const ultimateMPa = Math.max(props.ultimateMPa, 100);
  const enduranceLimitMPa = ultimateMPa * ratio;

  const meanStressMPa = Math.max(inp.steadyStressMPa, 0);
  const alternatingStressMPa = Math.max(inp.bendingStressMPa, 0) * S;

  const invNf =
    alternatingStressMPa / enduranceLimitMPa + meanStressMPa / ultimateMPa;
  const goodmanSafetyFactor = invNf > 1e-9 ? 1.0 / invNf : 99.9;

  let status: SafetyStatus = "ok";
  if (goodmanSafetyFactor < 1.2) {
    status = "fail";
  } else if (goodmanSafetyFactor < 1.8) {
    status = "warning";
  }

  return {
    meanStressMPa,
    alternatingStressMPa,
    enduranceLimitMPa,
    ultimateMPa,
    goodmanSafetyFactor,
    status,
  };
}
