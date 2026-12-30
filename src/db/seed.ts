import fs from "node:fs";
import path from "node:path";

import { eq } from "drizzle-orm";

import {
  FIXATION_ST20_2,
  FIXATION_TB25_32A115,
  FIXATION_TB32_36A115,
  FIXATION_TB40_50A127,
  FIXATIONS_HG,
  FIXATIONS_TB,
  getSerieASectionProperties,
  MATERIALS,
  PROFILE_20A115,
  PROFILE_25A115,
  PROFILE_32A115,
  PROFILE_36A115,
  PROFILE_50A127,
  PROFILES_20R60,
} from "../lib/turbine";
import { db } from "./index";
import { airfoils, bladeCombos, bladeRoots, materials, projects } from "./schema";

async function seed() {
  console.log("Iniciando seed do banco SteamSizedb.db...");

  // 1. Perfis (airfoils)
  const area50 = Number(getSerieASectionProperties("50A127").areaMm2.toFixed(2));
  const weight50 = Number((area50 * 1e-6 * 7850).toFixed(3));

  const airfoilEntries: (typeof airfoils.$inferInsert)[] = [
    {
      code: PROFILE_20A115.code,
      full_designation: PROFILE_20A115.fullDesignation,
      kind: "airfoil_coords",
      area_mm2: PROFILE_20A115.areaMm2,
      weight_kg_per_m: PROFILE_20A115.weightKgPerM,
      points_json: JSON.stringify(PROFILE_20A115.points),
      arcs_json: JSON.stringify(PROFILE_20A115.arcs),
      extra_specs_json: JSON.stringify({
        closingArcId: PROFILE_20A115.closingArcId,
        drawingRef: PROFILE_20A115.drawingRef,
      }),
    },
    {
      code: PROFILE_25A115.code,
      full_designation: "25A115/78°R",
      kind: "airfoil_coords",
      area_mm2: PROFILE_25A115.areaMm2,
      weight_kg_per_m: PROFILE_25A115.weightKgPerM,
      points_json: JSON.stringify(PROFILE_25A115.points),
      arcs_json: JSON.stringify(PROFILE_25A115.arcs),
      extra_specs_json: JSON.stringify({ closingArcId: "R16" }),
    },
    {
      code: PROFILE_32A115.code,
      full_designation: PROFILE_32A115.fullDesignation,
      kind: "airfoil_coords",
      area_mm2: PROFILE_32A115.areaMm2,
      weight_kg_per_m: PROFILE_32A115.weightKgPerM,
      points_json: JSON.stringify(PROFILE_32A115.points),
      arcs_json: JSON.stringify(PROFILE_32A115.arcs),
      extra_specs_json: JSON.stringify({ closingArcId: PROFILE_32A115.closingArcId }),
    },
    {
      code: PROFILE_36A115.code,
      full_designation: PROFILE_36A115.fullDesignation,
      kind: "airfoil_coords",
      area_mm2: PROFILE_36A115.areaMm2,
      weight_kg_per_m: PROFILE_36A115.weightKgPerM,
      points_json: JSON.stringify(PROFILE_36A115.points),
      arcs_json: JSON.stringify(PROFILE_36A115.arcs),
      extra_specs_json: JSON.stringify({ closingArcId: "R16" }),
    },
    {
      code: PROFILE_50A127.code,
      full_designation: PROFILE_50A127.fullDesignation,
      kind: "airfoil_coords",
      area_mm2: area50,
      weight_kg_per_m: weight50,
      points_json: JSON.stringify(PROFILE_50A127.points),
      arcs_json: JSON.stringify(PROFILE_50A127.arcs),
      extra_specs_json: JSON.stringify({ closingArcId: PROFILE_50A127.closingArcId }),
    },
    ...PROFILES_20R60.map(
      (p): typeof airfoils.$inferInsert => ({
        code: `20R60-${p.size}`,
        full_designation: `20R60 tamanho ${p.size}`,
        kind: "parametric",
        area_mm2: null,
        weight_kg_per_m: null,
        points_json: null,
        arcs_json: null,
        extra_specs_json: JSON.stringify(p),
      })
    ),
  ];

  for (const entry of airfoilEntries) {
    await db.insert(airfoils).values(entry).onConflictDoNothing();
  }

  // 2. Pés / Fixações (blade_roots)
  const rootEntries: (typeof bladeRoots.$inferInsert)[] = [
    ...FIXATIONS_HG.map(
      (hg): typeof bladeRoots.$inferInsert => ({
        code: `HG-${hg.size}`,
        family: "HG",
        top_width_mm: hg.baseWidth,
        neck1_width_mm: hg.neckWidth,
        neck2_width_mm: null,
        total_height_mm: hg.totalHeight,
        flank_angle_deg: hg.flankAngleDeg,
        groove_roughness_rmax_um: null,
        dimensions_json: JSON.stringify(hg),
      })
    ),
    {
      code: "TB25-PINHEIRO",
      family: "TB",
      top_width_mm: FIXATION_TB25_32A115.topWidthMm,
      neck1_width_mm: FIXATION_TB25_32A115.neck1WidthMm,
      neck2_width_mm: FIXATION_TB25_32A115.neck2WidthMm,
      total_height_mm: FIXATION_TB25_32A115.totalHeightMm,
      flank_angle_deg: FIXATION_TB25_32A115.flankAngleDeg,
      groove_roughness_rmax_um: FIXATION_TB25_32A115.grooveRoughnessRmaxUm,
      dimensions_json: JSON.stringify(FIXATION_TB25_32A115),
    },
    {
      code: "TB32-PINHEIRO",
      family: "TB",
      top_width_mm: FIXATION_TB32_36A115.topWidthMm,
      neck1_width_mm: FIXATION_TB32_36A115.neck1WidthMm,
      neck2_width_mm: FIXATION_TB32_36A115.neck2WidthMm,
      total_height_mm: FIXATION_TB32_36A115.totalHeightMm,
      flank_angle_deg: FIXATION_TB32_36A115.flankAngleDeg,
      groove_roughness_rmax_um: FIXATION_TB32_36A115.grooveRoughnessRmaxUm,
      dimensions_json: JSON.stringify(FIXATION_TB32_36A115),
    },
    {
      code: "TB40-PINHEIRO",
      family: "TB",
      top_width_mm: FIXATION_TB40_50A127.topWidthMm,
      neck1_width_mm: FIXATION_TB40_50A127.neck1WidthMm,
      neck2_width_mm: FIXATION_TB40_50A127.neck2WidthMm,
      total_height_mm: FIXATION_TB40_50A127.totalHeightMm,
      flank_angle_deg: FIXATION_TB40_50A127.flankAngleDeg,
      groove_roughness_rmax_um: FIXATION_TB40_50A127.grooveRoughnessRmaxUm,
      dimensions_json: JSON.stringify(FIXATION_TB40_50A127),
    },
    {
      code: FIXATION_ST20_2.code,
      family: FIXATION_ST20_2.family,
      top_width_mm: FIXATION_ST20_2.topWidthMm,
      neck1_width_mm: FIXATION_ST20_2.neck1WidthMm,
      neck2_width_mm: null,
      total_height_mm: FIXATION_ST20_2.totalHeightMm,
      flank_angle_deg: null,
      groove_roughness_rmax_um: null,
      dimensions_json: JSON.stringify(FIXATION_ST20_2),
    },
    ...FIXATIONS_TB.map(
      (tb): typeof bladeRoots.$inferInsert => ({
        code: `TB${tb.size}`,
        family: "TB",
        top_width_mm: tb.size,
        neck1_width_mm: tb.B1,
        neck2_width_mm: tb.B3,
        total_height_mm: tb.L1,
        flank_angle_deg: 14,
        groove_roughness_rmax_um: 16,
        dimensions_json: JSON.stringify(tb),
      })
    ),
  ];

  for (const entry of rootEntries) {
    await db.insert(bladeRoots).values(entry).onConflictDoNothing();
  }

  // 3. Combinações (blade_combos)
  const comboSpecs: {
    label: string;
    airfoilCode: string;
    rootCode: string;
    defaultRootAxialWidthMm: number;
  }[] = [
    { label: "20A115 / HG-20", airfoilCode: "20A115", rootCode: "HG-20", defaultRootAxialWidthMm: 20 },
    { label: "20A115 / ST20,2", airfoilCode: "20A115", rootCode: "ST20,2", defaultRootAxialWidthMm: 20.2 },
    { label: "25A115 / HG-16", airfoilCode: "25A115", rootCode: "HG-16", defaultRootAxialWidthMm: 16 },
    { label: "25A115 / HG-20", airfoilCode: "25A115", rootCode: "HG-20", defaultRootAxialWidthMm: 20 },
    { label: "32A115 / HG-20", airfoilCode: "32A115", rootCode: "HG-20", defaultRootAxialWidthMm: 20 },
    { label: "32A115 / TB-25", airfoilCode: "32A115", rootCode: "TB25-PINHEIRO", defaultRootAxialWidthMm: 25 },
    { label: "36A115 / TB-32", airfoilCode: "36A115", rootCode: "TB32-PINHEIRO", defaultRootAxialWidthMm: 32 },
    { label: "50A127 / TB-40", airfoilCode: "50A127", rootCode: "TB40-PINHEIRO", defaultRootAxialWidthMm: 40 },
  ];

  for (const c of comboSpecs) {
    const [af] = await db
      .select({ id: airfoils.id })
      .from(airfoils)
      .where(eq(airfoils.code, c.airfoilCode));
    const [rt] = await db
      .select({ id: bladeRoots.id })
      .from(bladeRoots)
      .where(eq(bladeRoots.code, c.rootCode));
    if (af && rt) {
      await db
        .insert(bladeCombos)
        .values({
          label: c.label,
          airfoil_id: af.id,
          root_id: rt.id,
          default_root_axial_width_mm: c.defaultRootAxialWidthMm,
        })
        .onConflictDoNothing();
    }
  }

  // 4. Materiais (materials)
  for (const mat of Object.values(MATERIALS)) {
    const category: "blade" | "rotor" = mat.category === "rotor" ? "rotor" : "blade";
    await db
      .insert(materials)
      .values({
        code: mat.id,
        category,
        density_kg_m3: mat.densityKgM3,
        properties_by_temp_json: JSON.stringify({
          name: mat.name,
          shearYieldFactor: mat.shearYieldFactor,
          curve: mat.curve,
        }),
      })
      .onConflictDoNothing();
  }

  // 5. Projetos / Presets (projects)
  const presetsDir = path.resolve(process.cwd(), "presets");
  if (fs.existsSync(presetsDir)) {
    const files = fs.readdirSync(presetsDir).filter((f) => f.endsWith(".json"));
    for (const file of files) {
      const fullPath = path.join(presetsDir, file);
      const raw = fs.readFileSync(fullPath, "utf-8");
      const code = file.replace(/\.tmx\.json$/i, "").replace(/\.json$/i, "");
      let meta: Record<string, unknown> = {};
      try {
        meta = JSON.parse(raw) as Record<string, unknown>;
      } catch {
        // mantém payload bruto
      }
      await db
        .insert(projects)
        .values({
          code,
          doc_ref: typeof meta.doc_ref === "string" ? meta.doc_ref : file,
          model: typeof meta.model === "string" ? meta.model : code,
          client: typeof meta.client === "string" ? meta.client : null,
          topology:
            Array.isArray(meta.extractions) && meta.extractions.length > 0
              ? `Extração (${meta.extractions.length})`
              : "Condensação / Contrapressão",
          payload_json: raw,
        })
        .onConflictDoNothing();
    }
  }

  const [afCount, rtCount, cbCount, matCount, prjCount] = await Promise.all([
    db.select().from(airfoils),
    db.select().from(bladeRoots),
    db.select().from(bladeCombos),
    db.select().from(materials),
    db.select().from(projects),
  ]);

  console.log(
    `Seed concluído: ${afCount.length} perfis, ${rtCount.length} pés, ${cbCount.length} combinações, ${matCount.length} materiais, ${prjCount.length} projetos.`
  );
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Erro no seed:", err);
    process.exit(1);
  });
