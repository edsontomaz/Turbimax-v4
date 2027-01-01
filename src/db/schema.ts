import { customType, doublePrecision, integer, pgSchema, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const catalog = pgSchema("dt_");

// Contrato comum com o SQLite: JSON serializado na fronteira do repositório.
// postgres.js com Drizzle entrega JSONB bruto como texto.
const jsonText = customType<{ data: string; driverData: string }>({
  dataType: () => "jsonb",
  toDriver(value) {
    JSON.parse(value);
    return value;
  },
  fromDriver: value => typeof value === "string" ? value : JSON.stringify(value),
});

export const airfoils = catalog.table("dt_airfoils", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  full_designation: text("full_designation").notNull(),
  kind: text("kind", { enum: ["airfoil_coords", "parametric"] }).notNull(),
  component_type: text("component_type", { enum: ["rotor", "reversor", "stator"] })
    .notNull()
    .default("rotor"),
  area_mm2: doublePrecision("area_mm2"),
  weight_kg_per_m: doublePrecision("weight_kg_per_m"),
  axial_chord_mm: doublePrecision("axial_chord_mm"),
  throat_mm: doublePrecision("throat_mm"),
  trailing_edge_mm: doublePrecision("trailing_edge_mm"),
  inlet_angle_deg: doublePrecision("inlet_angle_deg"),
  outlet_angle_deg: doublePrecision("outlet_angle_deg"),
  points_json: jsonText("points_json"),
  arcs_json: jsonText("arcs_json"),
  extra_specs_json: jsonText("extra_specs_json"),
  created_at: timestamp("created_at", { mode: "string", withTimezone: true }).notNull().defaultNow(),
});

export const bladeRoots = catalog.table("dt_blade_roots", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  family: text("family", { enum: ["HG", "TB", "CUSTOM"] }).notNull(),
  top_width_mm: doublePrecision("top_width_mm").notNull(),
  neck1_width_mm: doublePrecision("neck1_width_mm").notNull(),
  neck2_width_mm: doublePrecision("neck2_width_mm"),
  total_height_mm: doublePrecision("total_height_mm").notNull(),
  flank_angle_deg: doublePrecision("flank_angle_deg"),
  groove_roughness_rmax_um: doublePrecision("groove_roughness_rmax_um"),
  dimensions_json: jsonText("dimensions_json"),
  created_at: timestamp("created_at", { mode: "string", withTimezone: true }).notNull().defaultNow(),
});

export const bladeCombos = catalog.table(
  "dt_blade_combos",
  {
    id: serial("id").primaryKey(),
    label: text("label").notNull().unique(),
    airfoil_id: integer("airfoil_id")
      .notNull()
      .references(() => airfoils.id, { onDelete: "restrict" }),
    root_id: integer("root_id")
      .notNull()
      .references(() => bladeRoots.id, { onDelete: "restrict" }),
    default_root_axial_width_mm: doublePrecision("default_root_axial_width_mm"),
  },
  (table) => [
    uniqueIndex("dt_blade_combos_airfoil_root_idx").on(
      table.airfoil_id,
      table.root_id
    ),
  ]
);

export const materials = catalog.table("dt_materials", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  category: text("category", { enum: ["blade", "rotor"] }).notNull(),
  density_kg_m3: doublePrecision("density_kg_m3").notNull(),
  properties_by_temp_json: jsonText("properties_by_temp_json").notNull(),
});

export const projects = catalog.table("projects", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  doc_ref: text("doc_ref"),
  model: text("model"),
  client: text("client"),
  topology: text("topology"),
  payload_json: jsonText("payload_json").notNull(),
  updated_at: timestamp("updated_at", { mode: "string", withTimezone: true }).notNull().defaultNow(),
});

export type AirfoilRow = typeof airfoils.$inferSelect;
export type BladeRootRow = typeof bladeRoots.$inferSelect;
export type BladeComboRow = typeof bladeCombos.$inferSelect;
export type MaterialRow = typeof materials.$inferSelect;
export type ProjectRow = typeof projects.$inferSelect;
