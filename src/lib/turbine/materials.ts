export type MaterialId = "X20CrMo13" | "X22CrMoV12-1" | "GENERIC_STEEL";

export interface MaterialTempPoint {
  tempC: number;
  /** Limite de escoamento Rp0,2 [MPa] */
  yieldMPa: number;
  /** Limite de resistência Rm [MPa] */
  ultimateMPa: number;
  /** Módulo de elasticidade E [MPa] */
  youngModulusMPa: number;
}

export interface MaterialSpec {
  id: MaterialId;
  name: string;
  densityKgM3: number;
  /** Tensão limite de escoamento na torção / cisalhamento (fração de Rp0,2; padrão ~0.58) */
  shearYieldFactor: number;
  curve: readonly MaterialTempPoint[];
}

export type SafetyStatus = "ok" | "warning" | "fail";

export interface SafetyEvaluation {
  materialId: MaterialId;
  tempC: number;
  yieldMPa: number;
  allowableMPa: number;
  stressMPa: number;
  safetyFactor: number;
  status: SafetyStatus;
}

/**
 * Curvas de referência ilustrativas (MPa x °C).
 * Substituir pelos valores exatos do certificado/norma adotada pela engenharia.
 */
export const MATERIALS: Record<MaterialId, MaterialSpec> = {
  X20CrMo13: {
    id: "X20CrMo13",
    name: "X20CrMo13 (referência — validar certificado)",
    densityKgM3: 7750,
    shearYieldFactor: 0.58,
    curve: [
      { tempC: 20, yieldMPa: 600, ultimateMPa: 800, youngModulusMPa: 215000 },
      { tempC: 200, yieldMPa: 530, ultimateMPa: 720, youngModulusMPa: 203000 },
      { tempC: 400, yieldMPa: 450, ultimateMPa: 640, youngModulusMPa: 188000 },
      { tempC: 500, yieldMPa: 380, ultimateMPa: 560, youngModulusMPa: 178000 },
    ],
  },
  "X22CrMoV12-1": {
    id: "X22CrMoV12-1",
    name: "X22CrMoV12-1 (referência — validar certificado)",
    densityKgM3: 7800,
    shearYieldFactor: 0.58,
    curve: [
      { tempC: 20, yieldMPa: 650, ultimateMPa: 850, youngModulusMPa: 216000 },
      { tempC: 300, yieldMPa: 540, ultimateMPa: 740, youngModulusMPa: 196000 },
      { tempC: 450, yieldMPa: 470, ultimateMPa: 670, youngModulusMPa: 183000 },
      { tempC: 550, yieldMPa: 390, ultimateMPa: 560, youngModulusMPa: 172000 },
    ],
  },
  GENERIC_STEEL: {
    id: "GENERIC_STEEL",
    name: "Aço estrutural genérico (fallback)",
    densityKgM3: 7850,
    shearYieldFactor: 0.58,
    curve: [
      { tempC: 20, yieldMPa: 350, ultimateMPa: 550, youngModulusMPa: 210000 },
      { tempC: 400, yieldMPa: 260, ultimateMPa: 450, youngModulusMPa: 185000 },
    ],
  },
};

function lerp(x: number, x0: number, y0: number, x1: number, y1: number): number {
  if (x1 === x0) return y0;
  return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
}

export function interpolateMaterialAtTemp(
  materialId: MaterialId,
  tempC: number
): MaterialTempPoint {
  const mat = MATERIALS[materialId];
  const pts = mat.curve;
  if (tempC <= pts[0].tempC) return { ...pts[0], tempC };
  const last = pts[pts.length - 1];
  if (tempC >= last.tempC) return { ...last, tempC };

  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    if (tempC >= p0.tempC && tempC <= p1.tempC) {
      return {
        tempC,
        yieldMPa: lerp(tempC, p0.tempC, p0.yieldMPa, p1.tempC, p1.yieldMPa),
        ultimateMPa: lerp(tempC, p0.tempC, p0.ultimateMPa, p1.tempC, p1.ultimateMPa),
        youngModulusMPa: lerp(
          tempC,
          p0.tempC,
          p0.youngModulusMPa,
          p1.tempC,
          p1.youngModulusMPa
        ),
      };
    }
  }
  return { ...last, tempC };
}

/** Avalia tensão contra limite admissível e retorna semáforo */
export function evaluateSafetyFactor(params: {
  materialId: MaterialId;
  tempC: number;
  stressMPa: number;
  mode?: "tension" | "shear";
  /** Fator mínimo para verde (padrão: 1.5) */
  minOkFactor?: number;
  /** Fator mínimo para amarelo (padrão: 1.15) */
  minWarningFactor?: number;
}): SafetyEvaluation {
  const {
    materialId,
    tempC,
    stressMPa,
    mode = "tension",
    minOkFactor = 1.5,
    minWarningFactor = 1.15,
  } = params;

  const props = interpolateMaterialAtTemp(materialId, tempC);
  const baseLimit =
    mode === "shear"
      ? props.yieldMPa * MATERIALS[materialId].shearYieldFactor
      : props.yieldMPa;

  const allowableMPa = baseLimit / minOkFactor;
  const safetyFactor =
    stressMPa > 0 ? baseLimit / stressMPa : Number.POSITIVE_INFINITY;

  const status: SafetyStatus =
    safetyFactor >= minOkFactor
      ? "ok"
      : safetyFactor >= minWarningFactor
        ? "warning"
        : "fail";

  return {
    materialId,
    tempC,
    yieldMPa: baseLimit,
    allowableMPa,
    stressMPa,
    safetyFactor,
    status,
  };
}
