import {materialValues} from "@/db/catalog";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db, airfoils, bladeCombos, bladeRoots, materials } from "@/db";

interface RouteContext {
  params: Promise<{ kind: string; id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { kind, id: idParam } = await context.params;
    const id = Number(idParam);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ detail: "ID inválido." }, { status: 400 });
    }
    const data = (await request.json()) as Record<string, unknown>;

    if (kind === "material") {
      const [old]=await db.select().from(materials).where(eq(materials.id,id));
      if(!old) return NextResponse.json({detail:"Material não encontrado."},{status:404});
      const values=materialValues({densityKgM3:old.density_kg_m3,propertiesByTemp:JSON.parse(old.properties_by_temp_json),...data,code:old.code,category:old.category});
      const [item]=await db.update(materials).set(values).where(eq(materials.id,id)).returning();
      return NextResponse.json(item);
    }
    if (kind === "airfoil") {
      const updates: Partial<typeof airfoils.$inferInsert> = {};
      if (typeof data.code==="string" && data.code.trim()) updates.code=data.code.trim();
      if (data.kind==="airfoil_coords" || data.kind==="parametric") updates.kind=data.kind;
      if (typeof data.fullDesignation === "string") updates.full_designation = data.fullDesignation;
      if (typeof data.areaMm2 === "number" || data.areaMm2 === null) {
        updates.area_mm2 = data.areaMm2 as number | null;
      }
      if (typeof data.weightKgPerM === "number" || data.weightKgPerM === null) {
        updates.weight_kg_per_m = data.weightKgPerM as number | null;
      }
      if (typeof data.axialChordMm === "number" || data.axialChordMm === null) {
        updates.axial_chord_mm = data.axialChordMm as number | null;
      }
      if (typeof data.trailingEdgeMm === "number" || data.trailingEdgeMm === null) {
        updates.trailing_edge_mm = data.trailingEdgeMm as number | null;
      }
      if (data.points !== undefined) updates.points_json = JSON.stringify(data.points);
      if (data.arcs !== undefined) updates.arcs_json = JSON.stringify(data.arcs);
      if (data.extraSpecs !== undefined) updates.extra_specs_json = JSON.stringify(data.extraSpecs);

      const [updated] = await db
        .update(airfoils)
        .set(updates)
        .where(eq(airfoils.id, id))
        .returning();
      if (!updated) return NextResponse.json({ detail: "Perfil não encontrado." }, { status: 404 });
      return NextResponse.json(updated);
    }

    if (kind === "root") {
      const updates: Partial<typeof bladeRoots.$inferInsert> = {};
      if (typeof data.topWidthMm === "number") updates.top_width_mm = data.topWidthMm;
      if (typeof data.neck1WidthMm === "number") updates.neck1_width_mm = data.neck1WidthMm;
      if (data.neck2WidthMm !== undefined) {
        updates.neck2_width_mm = data.neck2WidthMm === null ? null : Number(data.neck2WidthMm);
      }
      if (typeof data.totalHeightMm === "number") updates.total_height_mm = data.totalHeightMm;
      if (data.flankAngleDeg !== undefined) {
        updates.flank_angle_deg = data.flankAngleDeg === null ? null : Number(data.flankAngleDeg);
      }
      if (typeof data.grooveRoughnessRmaxUm==="number" || data.grooveRoughnessRmaxUm===null)
        updates.groove_roughness_rmax_um=data.grooveRoughnessRmaxUm;
      if (data.dimensions !== undefined) updates.dimensions_json = JSON.stringify(data.dimensions);

      const [updated] = await db
        .update(bladeRoots)
        .set(updates)
        .where(eq(bladeRoots.id, id))
        .returning();
      if (!updated) return NextResponse.json({ detail: "Fixação não encontrada." }, { status: 404 });
      return NextResponse.json(updated);
    }

    if (kind === "combo") {
      const updates: Partial<typeof bladeCombos.$inferInsert> = {};
      if (typeof data.airfoilId==="number") updates.airfoil_id=data.airfoilId;
      if (typeof data.rootId==="number") updates.root_id=data.rootId;
      if (typeof data.label === "string") updates.label = data.label;
      if (data.defaultRootAxialWidthMm !== undefined) {
        updates.default_root_axial_width_mm =
          data.defaultRootAxialWidthMm === null ? null : Number(data.defaultRootAxialWidthMm);
      }

      const [updated] = await db
        .update(bladeCombos)
        .set(updates)
        .where(eq(bladeCombos.id, id))
        .returning();
      if (!updated) {
        return NextResponse.json({ detail: "Combinação não encontrada." }, { status: 404 });
      }
      return NextResponse.json(updated);
    }

    return NextResponse.json({ detail: "Tipo 'kind' inválido." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { detail: err instanceof Error ? err.message : "Erro ao atualizar item." },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { kind, id: idParam } = await context.params;
    const id = Number(idParam);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ detail: "ID inválido." }, { status: 400 });
    }

    if (kind === "material") {
      const [deleted]=await db.delete(materials).where(eq(materials.id,id)).returning();
      return deleted ? NextResponse.json({deleted:true,id}) : NextResponse.json({detail:"Material não encontrado."},{status:404});
    }
    if (kind === "airfoil") {
      const refs = await db
        .select({ id: bladeCombos.id, label: bladeCombos.label })
        .from(bladeCombos)
        .where(eq(bladeCombos.airfoil_id, id));
      if (refs.length > 0) {
        return NextResponse.json(
          {
            detail: `Não é possível excluir: perfil referenciado em ${refs.length} combinação(ões) (${refs.map((r) => r.label).join(", ")}).`,
          },
          { status: 409 }
        );
      }
      const [deleted] = await db.delete(airfoils).where(eq(airfoils.id, id)).returning();
      if (!deleted) return NextResponse.json({ detail: "Perfil não encontrado." }, { status: 404 });
      return NextResponse.json({ deleted: true, id });
    }

    if (kind === "root") {
      const refs = await db
        .select({ id: bladeCombos.id, label: bladeCombos.label })
        .from(bladeCombos)
        .where(eq(bladeCombos.root_id, id));
      if (refs.length > 0) {
        return NextResponse.json(
          {
            detail: `Não é possível excluir: fixação referenciada em ${refs.length} combinação(ões) (${refs.map((r) => r.label).join(", ")}).`,
          },
          { status: 409 }
        );
      }
      const [deleted] = await db.delete(bladeRoots).where(eq(bladeRoots.id, id)).returning();
      if (!deleted) return NextResponse.json({ detail: "Fixação não encontrada." }, { status: 404 });
      return NextResponse.json({ deleted: true, id });
    }

    if (kind === "combo") {
      const [deleted] = await db.delete(bladeCombos).where(eq(bladeCombos.id, id)).returning();
      if (!deleted) {
        return NextResponse.json({ detail: "Combinação não encontrada." }, { status: 404 });
      }
      return NextResponse.json({ deleted: true, id });
    }

    return NextResponse.json({ detail: "Tipo 'kind' inválido." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { detail: err instanceof Error ? err.message : "Erro ao excluir item." },
      { status: 500 }
    );
  }
}
