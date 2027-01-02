export type MaterialCategory = "blade" | "rotor" | "general";

export type MaterialDataSource = "typical" | "standard" | "certificate";

export type MaterialId =
  | "X20CrMo13"
  | "X22CrMoV12-1"
  | "28CrMoNiV4-9"
  | "30CrMoNiV5-11"
  | "21CrMoV5-7"
  | "26NiCrMoV14-5"
  | "GENERIC_STEEL"
  | (string & {});

export interface MaterialTempPoint {
  tempC: number;
  /** Limite de escoamento Rp0,2 [MPa] */
  yieldMPa: number;
  /** Limite de resistência Rm [MPa] */
  ultimateMPa: number;
  /** Módulo de elasticidade E [MPa] */
  youngModulusMPa: number;
}

export interface CreepLmpPoint {
  /** Tensão de ruptura por fluência [MPa] */
  stressMPa: number;
  /** Parâmetro de Larson-Miller P_LM = T_K * (C + log10(t_r)) */
  lmp: number;
}

export interface CreepLmpParams {
  /** Constante C de Larson-Miller (típico ~20 para aços ferríticos/martensíticos) */
  lmpConstantC: number;
  /** Curva ordenada de tensão decrescente -> P_LM crescente */
  curve: readonly CreepLmpPoint[];
}

export interface MaterialSpec {
  id: MaterialId;
  name: string;
  category: MaterialCategory;
  densityKgM3: number;
  /** Tensão limite de escoamento na torção / cisalhamento (fração de Rp0,2; padrão ~0.58) */
  shearYieldFactor: number;
  /** Origem da curva de propriedades (típica de referência, norma ou certificado) */
  dataSource?: MaterialDataSource;
  /** Referência normativa ou de certificado (ex.: EN 10269, DIN, certificado interno) */
  standardRef?: string;
  /** Observações de rastreabilidade/auditoria */
  notes?: string;
  curve: readonly MaterialTempPoint[];
  /** Parâmetros opcionais de fluência (Larson-Miller) — calibrar com norma/certificado */
  creep?: CreepLmpParams;
}

export interface CertifiedMaterialImport {
  dataSource: MaterialDataSource;
  standardRef?: string;
  notes?: string;
  curve?: readonly MaterialTempPoint[];
  creep?: CreepLmpParams;
}

export function buildCertifiedMaterialSpec(
  base: MaterialSpec,
  patch: CertifiedMaterialImport
): MaterialSpec {
  return {
    ...base,
    dataSource: patch.dataSource,
    standardRef: patch.standardRef ?? base.standardRef,
    notes: patch.notes ?? base.notes,
    curve: patch.curve ?? base.curve,
    creep: patch.creep ?? base.creep,
  };
}

export function formatMaterialDataSourceLabel(source?: MaterialDataSource): string {
  if (source === "certificate") return "Certificado";
  if (source === "standard") return "Norma";
  return "Ref. típica";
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
  // --- Palhetas ---
  X20CrMo13: {
    id: "X20CrMo13",
    name: "X20CrMo13 (referência — validar certificado)",
    category: "blade",
    densityKgM3: 7750,
    shearYieldFactor: 0.58,
    dataSource: "typical",
    notes: "Curva típica de referência — substituir por norma/certificado.",
    curve: [
      { tempC: 20, yieldMPa: 600, ultimateMPa: 800, youngModulusMPa: 215000 },
      { tempC: 200, yieldMPa: 530, ultimateMPa: 720, youngModulusMPa: 203000 },
      { tempC: 400, yieldMPa: 450, ultimateMPa: 640, youngModulusMPa: 188000 },
      { tempC: 500, yieldMPa: 380, ultimateMPa: 560, youngModulusMPa: 178000 },
    ],
    creep: {
      lmpConstantC: 20,
      curve: [
        { stressMPa: 520, lmp: 15500 },
        { stressMPa: 380, lmp: 17200 },
        { stressMPa: 260, lmp: 18400 },
        { stressMPa: 175, lmp: 19300 },
        { stressMPa: 110, lmp: 20200 },
        { stressMPa: 65, lmp: 21100 },
      ],
    },
  },
  "X22CrMoV12-1": {
    id: "X22CrMoV12-1",
    name: "X22CrMoV12-1 (referência — validar certificado)",
    category: "blade",
    densityKgM3: 7800,
    shearYieldFactor: 0.58,
    dataSource: "typical",
    notes: "Curva típica de referência — substituir por norma/certificado.",
    curve: [
      { tempC: 20, yieldMPa: 650, ultimateMPa: 850, youngModulusMPa: 216000 },
      { tempC: 300, yieldMPa: 540, ultimateMPa: 740, youngModulusMPa: 196000 },
      { tempC: 450, yieldMPa: 470, ultimateMPa: 670, youngModulusMPa: 183000 },
      { tempC: 550, yieldMPa: 390, ultimateMPa: 560, youngModulusMPa: 172000 },
    ],
    creep: {
      lmpConstantC: 20,
      curve: [
        { stressMPa: 560, lmp: 16200 },
        { stressMPa: 420, lmp: 17900 },
        { stressMPa: 300, lmp: 19000 },
        { stressMPa: 215, lmp: 19800 },
        { stressMPa: 140, lmp: 20700 },
        { stressMPa: 85, lmp: 21600 },
      ],
    },
  },

  // --- Rotores / Eixos forjados ---
  "28CrMoNiV4-9": {
    id: "28CrMoNiV4-9",
    name: "28CrMoNiV4-9 (rotor — validar certificado)",
    category: "rotor",
    densityKgM3: 7850,
    shearYieldFactor: 0.58,
    dataSource: "typical",
    notes: "Curva típica de referência — substituir por norma/certificado.",
    curve: [
      { tempC: 20, yieldMPa: 600, ultimateMPa: 780, youngModulusMPa: 212000 },
      { tempC: 200, yieldMPa: 530, ultimateMPa: 710, youngModulusMPa: 200000 },
      { tempC: 400, yieldMPa: 440, ultimateMPa: 620, youngModulusMPa: 185000 },
      { tempC: 500, yieldMPa: 370, ultimateMPa: 540, youngModulusMPa: 175000 },
    ],
    creep: {
      lmpConstantC: 20,
      curve: [
        { stressMPa: 500, lmp: 16000 },
        { stressMPa: 360, lmp: 17700 },
        { stressMPa: 245, lmp: 18900 },
        { stressMPa: 165, lmp: 19700 },
        { stressMPa: 105, lmp: 20600 },
        { stressMPa: 60, lmp: 21500 },
      ],
    },
  },
  "30CrMoNiV5-11": {
    id: "30CrMoNiV5-11",
    name: "30CrMoNiV5-11 (rotor — validar certificado)",
    category: "rotor",
    densityKgM3: 7850,
    shearYieldFactor: 0.58,
    dataSource: "typical",
    notes: "Curva típica de referência — substituir por norma/certificado.",
    curve: [
      { tempC: 20, yieldMPa: 600, ultimateMPa: 780, youngModulusMPa: 212000 },
      { tempC: 200, yieldMPa: 535, ultimateMPa: 715, youngModulusMPa: 200000 },
      { tempC: 400, yieldMPa: 455, ultimateMPa: 635, youngModulusMPa: 185000 },
      { tempC: 500, yieldMPa: 385, ultimateMPa: 555, youngModulusMPa: 175000 },
    ],
  },
  "21CrMoV5-7": {
    id: "21CrMoV5-7",
    name: "21CrMoV5-7 (rotor/prisioneiros — validar certificado)",
    category: "rotor",
    densityKgM3: 7850,
    shearYieldFactor: 0.58,
    dataSource: "typical",
    notes: "Curva típica de referência — substituir por norma/certificado.",
    curve: [
      { tempC: 20, yieldMPa: 550, ultimateMPa: 730, youngModulusMPa: 211000 },
      { tempC: 200, yieldMPa: 485, ultimateMPa: 660, youngModulusMPa: 199000 },
      { tempC: 400, yieldMPa: 410, ultimateMPa: 585, youngModulusMPa: 184000 },
      { tempC: 500, yieldMPa: 345, ultimateMPa: 510, youngModulusMPa: 174000 },
    ],
  },
  "26NiCrMoV14-5": {
    id: "26NiCrMoV14-5",
    name: "26NiCrMoV14-5 (rotor BP — validar certificado)",
    category: "rotor",
    densityKgM3: 7860,
    shearYieldFactor: 0.58,
    dataSource: "typical",
    notes: "Curva típica de referência — substituir por norma/certificado.",
    curve: [
      { tempC: 20, yieldMPa: 680, ultimateMPa: 820, youngModulusMPa: 210000 },
      { tempC: 200, yieldMPa: 615, ultimateMPa: 755, youngModulusMPa: 198000 },
      { tempC: 350, yieldMPa: 560, ultimateMPa: 700, youngModulusMPa: 188000 },
      { tempC: 450, yieldMPa: 490, ultimateMPa: 630, youngModulusMPa: 178000 },
    ],
  },

  // --- Fallback ---
  GENERIC_STEEL: {
    id: "GENERIC_STEEL",
    name: "Aço estrutural genérico (fallback)",
    category: "general",
    densityKgM3: 7850,
    shearYieldFactor: 0.58,
    dataSource: "typical",
    notes: "Fallback genérico — não usar para garantia final.",
    curve: [
      { tempC: 20, yieldMPa: 350, ultimateMPa: 550, youngModulusMPa: 210000 },
      { tempC: 400, yieldMPa: 260, ultimateMPa: 450, youngModulusMPa: 185000 },
    ],
  },
};

export const BLADE_MATERIALS = Object.values(MATERIALS).filter(
  (m) => m.category === "blade" || m.category === "general"
);

export const ROTOR_MATERIALS = Object.values(MATERIALS).filter(
  (m) => m.category === "rotor" || m.category === "general"
);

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

const builtinMaterials = {...MATERIALS};
export function catalogMaterialSpec(row: import("./catalogRegistry").CatalogMaterial): MaterialSpec {
  const p = row.propertiesByTemp;
  if (!row.code?.trim() || Object.hasOwn(Object.prototype,row.code) ||
      !["blade","rotor"].includes(row.category) || !Number.isFinite(row.densityKgM3) || row.densityKgM3<=0 ||
      !Array.isArray(p?.curve) || !p.curve.length ||
      !p.curve.every((pt,i,arr)=> pt && Number.isFinite(pt.tempC) && (!i || arr[i-1].tempC < pt.tempC) &&
        [pt.yieldMPa,pt.ultimateMPa,pt.youngModulusMPa].every(v=>Number.isFinite(v)&&v>0)))
    throw new Error("Informe código, densidade positiva e curva térmica em temperaturas crescentes.");
  const base = builtinMaterials[row.code];
  const source = p.dataSource === "certificate" || p.dataSource === "standard" ? p.dataSource : "typical";
  const shear=Number(p.shearYieldFactor ?? base?.shearYieldFactor ?? 0.58);
  if(!Number.isFinite(shear)||shear<=0) throw new Error("Fator de cisalhamento inválido.");
  return {...base,id:row.code,category:base?.category==="general"?"general":row.category,
    densityKgM3:row.densityKgM3,name:String(p.name || row.code),curve:p.curve,
    shearYieldFactor:shear,dataSource:source,standardRef:String(p.standardRef ?? base?.standardRef ?? ""),
    notes:String(p.notes ?? base?.notes ?? "")};
}

export function installMaterials(rows:import("./catalogRegistry").CatalogMaterial[]) {
  const next = {...builtinMaterials};
  for (const row of rows) {
    try { next[row.code]=catalogMaterialSpec(row); }
    catch { continue; } // Legacy records without a usable curve cannot be interpolated.
  }
  for (const id of Object.keys(MATERIALS)) if (!Object.hasOwn(next,id)) delete MATERIALS[id];
  Object.assign(MATERIALS,next);
  BLADE_MATERIALS.splice(0,BLADE_MATERIALS.length,...Object.values(next).filter(m=>m.category!=="rotor"));
  ROTOR_MATERIALS.splice(0,ROTOR_MATERIALS.length,...Object.values(next).filter(m=>m.category!=="blade"));
}
