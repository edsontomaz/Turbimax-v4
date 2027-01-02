import type {
  CurtisStageRequest,
  CurtisStageResponse,
  FullTurbineRequest,
  FullTurbineResponse,
  NozzleGoverningPoint,
  NozzleGoverningRequest,
  StageOffDesignRequest,
  StageOffDesignResponse,
  ValveSizingRequest,
  ValveSizingResponse,
} from "@/types/turbine";

export interface SaturationPoint {
  s: number;
  h: number;
  P_bar: number;
}

export interface SaturationDome {
  x_100: SaturationPoint[];
  x_088: SaturationPoint[];
}

export interface StodolaPoint {
  load_pct: number;
  mass_flow_kg_s: number;
  P_in_bar: number;
}

export async function solveFullTurbine(
  payload: FullTurbineRequest, signal?: AbortSignal
): Promise<FullTurbineResponse> {
  const res = await fetch("/api/v1/turbine/solve", {
    signal,
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(typeof err.detail === "string" ? err.detail : JSON.stringify(err.detail));
  }
  return res.json();
}

export async function fetchSaturationDome(): Promise<SaturationDome> {
  const res = await fetch("/api/v1/steam/saturation-dome");
  if (!res.ok) throw new Error("Erro ao carregar curva de saturação.");
  return res.json();
}

export async function simulateOffDesignCurve(params: {
  m_dot_design: number;
  P_in_design: number;
  P_out_design: number;
  P_out_new: number;
  T_in_design: number;
  T_in_new: number;
}): Promise<StodolaPoint[]> {
  const loads = [30, 40, 50, 60, 70, 80, 90, 100];

  const results = await Promise.all(
    loads.map(async (load) => {
      const m_dot_new = (params.m_dot_design * load) / 100;
      const res = await fetch("/api/v1/offdesign/stodola", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          m_dot_design_kg_s: params.m_dot_design,
          m_dot_new_kg_s: m_dot_new,
          P_in_design_bar: params.P_in_design / 1e5,
          P_out_design_bar: params.P_out_design / 1e5,
          P_out_new_bar: params.P_out_new / 1e5,
          T_in_design_c: params.T_in_design - 273.15,
          T_in_new_c: params.T_in_new - 273.15,
        }),
      });
      if (!res.ok) throw new Error("Erro na simulação off-design.");
      const json = await res.json();
      return {
        load_pct: load,
        mass_flow_kg_s: m_dot_new,
        P_in_bar: json.P_in_new_bar as number,
      };
    })
  );

  return results;
}

export async function solveCurtisStage(
  payload: CurtisStageRequest
): Promise<CurtisStageResponse> {
  const res = await fetch("/api/v1/curtis/solve", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(typeof err.detail === "string" ? err.detail : JSON.stringify(err.detail));
  }
  return res.json();
}

export async function solveOffDesignStages(
  payload: StageOffDesignRequest
): Promise<StageOffDesignResponse> {
  const res = await fetch("/api/v1/offdesign/stages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(typeof err.detail === "string" ? err.detail : JSON.stringify(err.detail));
  }
  return res.json();
}

export async function listPresets(): Promise<string[]> {
  const res = await fetch("/api/v1/presets");
  if (!res.ok) return [];
  const json = await res.json();
  return json.presets ?? [];
}

export async function loadPreset(filename: string): Promise<FullTurbineRequest> {
  const res = await fetch(`/api/v1/presets/${encodeURIComponent(filename)}`);
  if (!res.ok) throw new Error(`Falha ao carregar preset ${filename}`);
  return res.json();
}

export async function solveNozzleGoverning(
  payload: NozzleGoverningRequest
): Promise<NozzleGoverningPoint[]> {
  const res = await fetch("/api/v1/offdesign/nozzle-governing", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(typeof err.detail === "string" ? err.detail : JSON.stringify(err.detail));
  }

  const json = await res.json();
  if (Array.isArray(json)) return json as NozzleGoverningPoint[];
  if (Array.isArray(json?.points)) return json.points as NozzleGoverningPoint[];
  throw new Error("Formato de resposta inesperado em /api/v1/offdesign/nozzle-governing.");
}

export async function sizeOrEvaluateValves(
  payload: ValveSizingRequest
): Promise<ValveSizingResponse> {
  const res = await fetch("/api/v1/valves/size", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(typeof err.detail === "string" ? err.detail : JSON.stringify(err.detail));
  }

  return res.json() as Promise<ValveSizingResponse>;
}
