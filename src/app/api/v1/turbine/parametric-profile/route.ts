import { NextResponse } from "next/server";

import {
  exportParametricProfileToDxf,
  generateParametricProfile,
  type ParametricProfileInput,
} from "@/lib/turbine/parametricProfile";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ParametricProfileInput;

    if (
      !Number.isFinite(body.dMeanM) ||
      body.dMeanM <= 0 ||
      !Number.isFinite(body.bladeHeightM) ||
      body.bladeHeightM <= 0 ||
      !Number.isFinite(body.inletAngleDeg) ||
      !Number.isFinite(body.outletAngleDeg)
    ) {
      return NextResponse.json(
        { detail: "Parâmetros geométricos/angulares inválidos para geração paramétrica." },
        { status: 400 }
      );
    }

    const result = generateParametricProfile({
      ...body,
      componentType: body.componentType === "stator" ? "stator" : "rotor",
      flowVelocityMs: Number.isFinite(body.flowVelocityMs) && body.flowVelocityMs > 0 ? body.flowVelocityMs : 250,
      kinematicViscosity:
        Number.isFinite(body.kinematicViscosity) && body.kinematicViscosity > 0
          ? body.kinematicViscosity
          : 1.5e-6,
    });
    const dxfContent = exportParametricProfileToDxf(result);

    return NextResponse.json({
      ...result,
      dxfContent,
    });
  } catch (err) {
    return NextResponse.json(
      {
        detail:
          err instanceof Error
            ? err.message
            : "Erro ao gerar perfil paramétrico.",
      },
      { status: 400 }
    );
  }
}
