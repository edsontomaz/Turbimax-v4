import { NextResponse } from "next/server";

import { StodolaOffDesign } from "@/lib/turbine";

export async function POST(request: Request) {
  try {
    const req = (await request.json()) as {
      m_dot_design_kg_s: number;
      m_dot_new_kg_s: number;
      P_in_design_bar: number;
      P_out_design_bar: number;
      P_out_new_bar: number;
      T_in_design_c: number;
      T_in_new_c: number;
    };

    const p_new = StodolaOffDesign.inlet_pressure_at_part_load({
      m_dot_design: req.m_dot_design_kg_s,
      m_dot_new: req.m_dot_new_kg_s,
      P_in_design: req.P_in_design_bar * 1e5,
      P_out_design: req.P_out_design_bar * 1e5,
      P_out_new: req.P_out_new_bar * 1e5,
      T_in_design: req.T_in_design_c + 273.15,
      T_in_new: req.T_in_new_c + 273.15,
    });

    return NextResponse.json({ P_in_new_bar: p_new / 1e5 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro no cálculo Stodola.";
    return NextResponse.json({ detail: message }, { status: 400 });
  }
}
