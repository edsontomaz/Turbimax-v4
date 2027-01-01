import { NextResponse } from "next/server";

import { NozzleGoverningSolver, ValveGroup } from "@/lib/turbine";
import type { NozzleGoverningRequest } from "@/types/turbine";

export async function POST(request: Request) {
  try {
    const req = (await request.json()) as NozzleGoverningRequest;

    const valves: ValveGroup[] = req.valves.map((v) => ({
      name: v.name,
      max_flow_kg_s: v.max_flow_kg_s,
      n_nozzles: v.n_nozzles,
    }));

    const cfg = {
      P_in_design_pa: req.P_in_design_pa,
      T_in_design_k: req.T_in_design_k,
      P_chamber_design_pa: req.P_chamber_design_pa,
      P_ex_design_pa: req.P_ex_design_pa,
      m_dot_design_kg_s: req.m_dot_design_kg_s,
      valves,
      injector_segments: req.injector_segments,
      e_partial_first_stage: req.e_partial_first_stage,
      d_mean_reg_m: req.d_mean_reg_m,
      rpm: req.rpm,
      valve_dp_rel_full_open: req.valve_dp_rel_full_open,
      eta_reg_design: req.eta_reg_design,
      eta_downstream_design: req.eta_downstream_design,
      power_train: req.power_train ?? null,
    };

    const points = req.flow_points_kg_s.map((flow) =>
      NozzleGoverningSolver.solve_point(
        cfg,
        flow,
        req.P_in_op_pa ?? null,
        req.T_in_op_k ?? null,
        req.P_ex_op_pa ?? null
      )
    );

    return NextResponse.json({ points });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro na regulação por grupos de bocais.";
    return NextResponse.json({ detail: message }, { status: 422 });
  }
}
