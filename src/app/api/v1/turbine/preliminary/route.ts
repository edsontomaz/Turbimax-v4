import { readCatalog } from "@/db/catalog";
import { setCatalogSnapshot } from "@/lib/turbine/catalogRegistry";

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

    const catalog = await readCatalog().catch(() => ({
      airfoils: [],
      roots: [],
      combos: [],
      materials: [],
    }));
    setCatalogSnapshot(catalog);
    const profileStrategy =
      body.profileStrategy === "new_parametric" || body.profileStrategy === "auto"
        ? body.profileStrategy
        : "existing";

    const result = generatePreliminaryDesign({
      ...body,
      profileStrategy,
      optimizeForEfficiency: body.optimizeForEfficiency ?? true,
      catalogAirfoils: body.catalogAirfoils ?? catalog.airfoils,
      bladeRoots: body.bladeRoots ?? catalog.roots,
      bladeCombos: body.bladeCombos ?? catalog.combos,
    });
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
