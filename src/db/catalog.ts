import { catalogMaterialSpec } from "@/lib/turbine/materials";
import { eq } from "drizzle-orm";
import { db, airfoils, bladeCombos, bladeRoots, materials } from "./index";
import type { CatalogSnapshot } from "@/lib/turbine/catalogRegistry";

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
    if (!raw) return fallback;
    try {
        return JSON.parse(raw) as T;
    } catch {
        return fallback;
    }
}

export async function readCatalog(validCompFilter?: "stator" | "rotor" | "reversor" | null): Promise<CatalogSnapshot> {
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

    return {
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
    };
}

export function materialValues(data: Record<string, unknown>) {
    const row = {
        id: 0,
        code: String(data.code ?? "").trim(),
        category: data.category as "blade" | "rotor",
        densityKgM3: Number(data.densityKgM3),
        propertiesByTemp: data.propertiesByTemp as Record<string, unknown>,
    };
    catalogMaterialSpec(row);
    return {
        code: row.code,
        category: row.category,
        density_kg_m3: row.densityKgM3,
        properties_by_temp_json: JSON.stringify(row.propertiesByTemp),
    };
}
