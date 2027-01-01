import { inArray } from "drizzle-orm";
import { airfoils } from "@/db/schema";
import { NextResponse } from "next/server";

import {
  generatePreliminaryDesign,
  type PreliminaryDesignInput,
} from "@/lib/turbine";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as PreliminaryDesignInput;

    if (
      !Number.isFinite(body.P_in_pa) ||
      !Number.isFinite(body.T_in_k) ||
      !Number.isFinite(body.P_ex_pa) ||
      !Number.isFinite(body.m_dot_in_kg_s) ||
      !Number.isFinite(body.rpm)
    ) {
      return NextResponse.json(
        { detail: "Parâmetros de processo inválidos (P_in, T_in, P_ex, m_dot_in, rpm)." },
        { status: 400 }
      );
    }

    let statorProfiles = body.statorProfiles;
    if (statorProfiles == null) {
      try {
        const { db } = await import("@/db");
        statorProfiles = db.select({
          id: airfoils.id,
          code: airfoils.code,
          chord_mm: airfoils.axial_chord_mm,
          trailing_edge_mm: airfoils.trailing_edge_mm,
          inlet_angle_deg: airfoils.inlet_angle_deg,
          outlet_angle_deg: airfoils.outlet_angle_deg,
        }).from(airfoils).where(inArray(airfoils.component_type, ["stator", "reversor"])).all();
      } catch (error) {
        console.warn("Catálogo de estatores indisponível", error);
        statorProfiles = [];
      }
    }
    const result = generatePreliminaryDesign({ ...body, statorProfiles });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      {
        detail:
          err instanceof Error
            ? err.message
            : "Erro ao gerar pré-projeto automático.",
      },
      { status: 400 }
    );
  }
}
