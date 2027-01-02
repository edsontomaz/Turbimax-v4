import type {
  FullTurbineRequest,
  PersistedNozzleGoverningState,
  PersistedValvePanelState,
} from "@/types/turbine";

const PROTECTED_BASE_CODES = new Set([
  "modelo_1",
  "modelo 1",
  "modelo-1",
  "modelo_2",
  "modelo 2",
  "modelo-2",
  "modelo_1.tmx.json",
  "modelo_2.tmx.json",
]);

function normalizeKey(value?: string | null): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

/**
 * Identifica se um projeto corresponde aos modelos base protegidos (Modelo 1 ou Modelo 2).
 * Não marca cópias modificadas (ex.: "Modelo 1 — Modificado" ou "modelo_1_copia").
 */
export function isProtectedBaseProject(proj: {
  code?: string | null;
  model?: string | null;
}): boolean {
  const codeNorm = normalizeKey(proj.code);
  const modelNorm = normalizeKey(proj.model);
  if (PROTECTED_BASE_CODES.has(codeNorm)) return true;
  if (PROTECTED_BASE_CODES.has(modelNorm)) return true;
  if (
    /^modelo[\s_-]*(1|2)\s*\(base\)$/.test(modelNorm) ||
    /^modelo[\s_-]*(1|2)\s*[-–—]\s*(tgm|tm\s*35000a|cte25)/i.test(modelNorm)
  ) {
    return true;
  }
  return false;
}

/**
 * Sugere um nome/código editável para salvar uma cópia modificada de um projeto base.
 */
export function suggestModifiedProjectName(baseName: string): string {
  const clean = baseName.trim() || "Projeto";
  return `${clean} — Modificado`;
}

export interface ProjectPersistenceExtras {
  valveSizingState?: {
    hp?: PersistedValvePanelState | null;
    lp?: PersistedValvePanelState | null;
  } | null;
  nozzleGoverningState?: PersistedNozzleGoverningState | null;
}

/**
 * Monta o payload completo de persistência de projeto (retrocompatível).
 */
export function serializeProjectPayload(
  req: FullTurbineRequest,
  extras?: ProjectPersistenceExtras
): FullTurbineRequest {
  const payload: FullTurbineRequest = {
    ...req,
  };
  if (extras?.valveSizingState !== undefined) {
    payload.valveSizingState = extras.valveSizingState;
  }
  if (extras?.nozzleGoverningState !== undefined) {
    payload.nozzleGoverningState = extras.nozzleGoverningState;
  }
  return payload;
}

/**
 * Desserializa um payload salvo no SQLite com fallback seguro para projetos antigos
 * que não possuem `valveSizingState` ou `nozzleGoverningState`.
 */
export function deserializeProjectPayload(raw: FullTurbineRequest): {
  req: FullTurbineRequest;
  valveSizingState: {
    hp?: PersistedValvePanelState | null;
    lp?: PersistedValvePanelState | null;
  } | null;
  nozzleGoverningState: PersistedNozzleGoverningState | null;
} {
  const valveSizingState = raw.valveSizingState ?? null;
  const nozzleGoverningState = raw.nozzleGoverningState ?? null;
  return {
    req: raw,
    valveSizingState,
    nozzleGoverningState,
  };
}
