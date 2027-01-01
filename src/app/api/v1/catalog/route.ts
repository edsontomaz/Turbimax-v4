import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db, airfoils, bladeCombos, bladeRoots, materials } from "@/db";

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const compFilter = url.searchParams.get("componentType");
    const validCompFilter =
      compFilter === "stator" || compFilter === "rotor" || compFilter === "reversor" ? compFilter : null;

    const [afRows, rtRows, cbRows, matRows] = await Promise.all([
      validCompFilter
        ? db.select().from(airfoils).where(eq(airfoils.component_type, validCompFilter))
        : db.select().from(airfoils),
      db.select().from(bladeRoots),
      db.select().from(bladeCombos),
      db.select().from(materials),
    ]);

    const afById = new Map(afRows.map((a) => [a.id, a.code]));
    const rtById = new Map(rtRows.map((r) => [r.id, r.code]));

    return NextResponse.json({
      airfoils: afRows.map((a) => ({
        id: a.id,
        code: a.code,
        fullDesignation: a.full_designation,
        kind: a.kind,
        componentType: a.component_type ?? "rotor",
        areaMm2: a.area_mm2,
        weightKgPerM: a.weight_kg_per_m,
        axialChordMm: a.axial_chord_mm,
        throatMm: a.throat_mm,
        trailingEdgeMm: a.trailing_edge_mm,
        inletAngleDeg: a.inlet_angle_deg,
        outletAngleDeg: a.outlet_angle_deg,
        points: safeJsonParse(a.points_json, null),
        arcs: safeJsonParse(a.arcs_json, null),
        extraSpecs: safeJsonParse(a.extra_specs_json, null),
        createdAt: a.created_at,
      })),
      roots: rtRows.map((r) => ({
        id: r.id,
        code: r.code,
        family: r.family,
        topWidthMm: r.top_width_mm,
        neck1WidthMm: r.neck1_width_mm,
        neck2WidthMm: r.neck2_width_mm,
        totalHeightMm: r.total_height_mm,
        flankAngleDeg: r.flank_angle_deg,
        grooveRoughnessRmaxUm: r.groove_roughness_rmax_um,
        dimensions: safeJsonParse(r.dimensions_json, null),
        createdAt: r.created_at,
      })),
      combos: cbRows.map((c) => ({
        id: c.id,
        label: c.label,
        airfoilId: c.airfoil_id,
        rootId: c.root_id,
        airfoilCode: afById.get(c.airfoil_id),
        rootCode: rtById.get(c.root_id),
        defaultRootAxialWidthMm: c.default_root_axial_width_mm,
      })),
      materials: matRows.map((m) => ({
        id: m.id,
        code: m.code,
        category: m.category,
        densityKgM3: m.density_kg_m3,
        propertiesByTemp: safeJsonParse(m.properties_by_temp_json, {}),
      })),
    });
  } catch (err) {
    return NextResponse.json(
      { detail: err instanceof Error ? err.message : "Erro ao carregar catálogo." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      kind?: "airfoil" | "root" | "combo";
      data?: Record<string, unknown>;
    };

    if (!body.kind || !body.data) {
      return NextResponse.json(
        { detail: "Informe 'kind' (airfoil | root | combo) e 'data'." },
        { status: 400 }
      );
    }

    if (body.kind === "airfoil") {
      const code = String(body.data.code ?? "").trim();
      const fullDesignation = String(body.data.fullDesignation ?? code).trim();
      const airfoilKind = body.data.kind === "parametric" ? "parametric" : "airfoil_coords";
      if (!code) {
        return NextResponse.json({ detail: "Campo 'code' é obrigatório." }, { status: 400 });
      }
      const existing = await db.select().from(airfoils).where(eq(airfoils.code, code));
      if (existing.length > 0) {
        return NextResponse.json(
          { detail: `Perfil '${code}' já existe no catálogo.` },
          { status: 409 }
        );
      }

      const componentType =
        body.data.componentType === "stator" ? "stator" : body.data.componentType === "reversor" ? "reversor" : "rotor";
      const [inserted] = await db
        .insert(airfoils)
        .values({
          code,
          full_designation: fullDesignation,
          kind: airfoilKind,
          component_type: componentType,
          area_mm2: typeof body.data.areaMm2 === "number" ? body.data.areaMm2 : null,
          weight_kg_per_m:
            typeof body.data.weightKgPerM === "number" ? body.data.weightKgPerM : null,
          axial_chord_mm:
            typeof body.data.axialChordMm === "number" ? body.data.axialChordMm : null,
          throat_mm: typeof body.data.throatMm === "number" ? body.data.throatMm : null,
          trailing_edge_mm:
            typeof body.data.trailingEdgeMm === "number" ? body.data.trailingEdgeMm : null,
          inlet_angle_deg:
            typeof body.data.inletAngleDeg === "number" ? body.data.inletAngleDeg : null,
          outlet_angle_deg:
            typeof body.data.outletAngleDeg === "number" ? body.data.outletAngleDeg : null,
          points_json: body.data.points ? JSON.stringify(body.data.points) : null,
          arcs_json: body.data.arcs ? JSON.stringify(body.data.arcs) : null,
          extra_specs_json: body.data.extraSpecs ? JSON.stringify(body.data.extraSpecs) : null,
        })
        .returning();

      return NextResponse.json({ id: inserted.id, code: inserted.code }, { status: 201 });
    }

    if (body.kind === "root") {
      const code = String(body.data.code ?? "").trim();
      const family =
        body.data.family === "HG" || body.data.family === "TB" ? body.data.family : "CUSTOM";
      const topWidthMm = Number(body.data.topWidthMm);
      const neck1WidthMm = Number(body.data.neck1WidthMm);
      const totalHeightMm = Number(body.data.totalHeightMm);
      if (
        !code ||
        !Number.isFinite(topWidthMm) ||
        !Number.isFinite(neck1WidthMm) ||
        !Number.isFinite(totalHeightMm)
      ) {
        return NextResponse.json(
          { detail: "Campos obrigatórios: code, topWidthMm, neck1WidthMm e totalHeightMm." },
          { status: 400 }
        );
      }
      const existing = await db.select().from(bladeRoots).where(eq(bladeRoots.code, code));
      if (existing.length > 0) {
        return NextResponse.json(
          { detail: `Fixação '${code}' já existe no catálogo.` },
          { status: 409 }
        );
      }

      const [inserted] = await db
        .insert(bladeRoots)
        .values({
          code,
          family,
          top_width_mm: topWidthMm,
          neck1_width_mm: neck1WidthMm,
          neck2_width_mm:
            body.data.neck2WidthMm != null && Number.isFinite(Number(body.data.neck2WidthMm))
              ? Number(body.data.neck2WidthMm)
              : null,
          total_height_mm: totalHeightMm,
          flank_angle_deg:
            body.data.flankAngleDeg != null && Number.isFinite(Number(body.data.flankAngleDeg))
              ? Number(body.data.flankAngleDeg)
              : null,
          groove_roughness_rmax_um:
            body.data.grooveRoughnessRmaxUm != null &&
            Number.isFinite(Number(body.data.grooveRoughnessRmaxUm))
              ? Number(body.data.grooveRoughnessRmaxUm)
              : null,
          dimensions_json: body.data.dimensions ? JSON.stringify(body.data.dimensions) : null,
        })
        .returning();

      return NextResponse.json({ id: inserted.id, code: inserted.code }, { status: 201 });
    }

    if (body.kind === "combo") {
      const airfoilId = Number(body.data.airfoilId);
      const rootId = Number(body.data.rootId);
      const label = String(body.data.label ?? "").trim();
      if (!label || !Number.isInteger(airfoilId) || !Number.isInteger(rootId)) {
        return NextResponse.json(
          { detail: "Campos obrigatórios: label, airfoilId e rootId." },
          { status: 400 }
        );
      }
      const existing = await db.select().from(bladeCombos).where(eq(bladeCombos.label, label));
      if (existing.length > 0) {
        return NextResponse.json(
          { detail: `Combinação '${label}' já existe no catálogo.` },
          { status: 409 }
        );
      }

      const [inserted] = await db
        .insert(bladeCombos)
        .values({
          label,
          airfoil_id: airfoilId,
          root_id: rootId,
          default_root_axial_width_mm:
            body.data.defaultRootAxialWidthMm != null &&
            Number.isFinite(Number(body.data.defaultRootAxialWidthMm))
              ? Number(body.data.defaultRootAxialWidthMm)
              : null,
        })
        .returning();

      return NextResponse.json({ id: inserted.id, label: inserted.label }, { status: 201 });
    }

    return NextResponse.json({ detail: "Tipo 'kind' inválido." }, { status: 400 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erro ao salvar no catálogo.";
    const status = msg.includes("UNIQUE") ? 409 : 500;
    return NextResponse.json({ detail: msg }, { status });
  }
}
