import { NextResponse } from "next/server";

import { CurtisStageSolver, SteamProperties } from "@/lib/turbine";
import type { CurtisStageRequest, CurtisStageResponse } from "@/types/turbine";

export async function POST(request: Request) {
  try {
    const req = (await request.json()) as CurtisStageRequest & {
      c0_m_s?: number;
      rho_1?: number;
      rho_guide?: number;
      rho_2?: number;
    };
    const inlet = SteamProperties.from_pt(req.P_in_pa, req.T_in_k);
    const out = CurtisStageSolver.solve({
      inlet_state: inlet,
      P_out: req.P_out_pa,
      mass_flow: req.mass_flow_kg_s,
      rpm: req.rpm,
      d_mean: req.d_mean_m,
      c0: req.c0_m_s,
      rho_1: req.rho_1,
      rho_guide: req.rho_guide,
      rho_2: req.rho_2,
      alpha1_deg: req.alpha1_deg,
      beta2_deg: req.beta2_deg,
      alpha1_prime_deg: req.alpha1_prime_deg,
      beta2_prime_deg: req.beta2_prime_deg,
      e_partial: req.e_partial,
    });

    const resp: CurtisStageResponse = {
      u_m_s: out.u,
      u_over_c0: out.u_over_c0,
      c1_m_s: out.c1,
      mach1: out.mach1,
      c2_m_s: out.c2,
      c1_prime_m_s: out.c1_prime,
      c2_prime_m_s: out.c2_prime,
      Lu_row1_kj_kg: out.Lu_row1_j_kg / 1e3,
      Lu_row2_kj_kg: out.Lu_row2_j_kg / 1e3,
      Lu_total_kj_kg: out.Lu_total_j_kg / 1e3,
      eta_blading: out.eta_blading,
      eta_oi: out.eta_oi,
      power_kw: out.power_kw,
      l1_mm: out.l1_mm,
      l2_prime_mm: out.l2_prime_mm,
      T_out_c: out.outlet_state.T - 273.15,
      x_out: out.outlet_state.x,
      energy_closure_error_pct: out.energy_closure_error_pct,
      alerts: out.alerts,
    };

    return NextResponse.json(resp);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro ao resolver Roda Curtis.";
    return NextResponse.json({ detail: message }, { status: 422 });
  }
}
