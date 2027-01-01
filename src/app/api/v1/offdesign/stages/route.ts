import { NextResponse } from "next/server";

import { StageOffDesignSolver, TurbineSolver } from "@/lib/turbine";
import type { StageOffDesignRequest, StageOffDesignResponse } from "@/types/turbine";

export async function POST(request: Request) {
  try {
    const req = (await request.json()) as StageOffDesignRequest;
    const d = req.design;

    const design_res = TurbineSolver.solve_full_turbine({
      P_in: d.P_in_pa,
      T_in: d.T_in_k,
      P_ex: d.P_ex_pa,
      m_dot_in: d.m_dot_in_kg_s,
      extractions: (d.extractions ?? []).map((e) => ({
        pressure: e.pressure_pa,
        mass_flow: e.mass_flow_kg_s,
      })),
      rpm: d.rpm,
      section_diameters: d.sections_geometry.map((s) => s.d_mean_m),
      section_reactions: d.sections_geometry.map((s) => s.reaction),
      injector_segments: d.injector_segments,
      e_partial_first_stage: d.e_partial_first_stage,
    });

    const stages = StageOffDesignSolver.evaluate_turbine_part_load({
      design_result: design_res,
      section_diameters: d.sections_geometry.map((s) => s.d_mean_m),
      section_reactions: d.sections_geometry.map((s) => s.reaction),
      rpm_design: d.rpm,
      load_ratio: req.load_ratio,
      P_ex_new_pa: req.P_ex_new_pa,
      T_in_new_k: req.T_in_new_k,
      rpm_new: req.rpm_new ?? null,
    });

    const neg_count = stages.filter((st) => st.negative_root_reaction || st.rho_new < 0.0).length;

    const resp: StageOffDesignResponse = {
      load_ratio: req.load_ratio,
      stages,
      negative_reaction_count: neg_count,
    };

    return NextResponse.json(resp);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro no off-design por estágio.";
    return NextResponse.json({ detail: message }, { status: 422 });
  }
}
