import { sql } from "drizzle-orm";
import {
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const airfoils = sqliteTable("dt_airfoils", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().unique(),
  full_designation: text("full_designation").notNull(),
  kind: text("kind", { enum: ["airfoil_coords", "parametric"] }).notNull(),
  component_type: text("component_type", { enum: ["rotor", "reversor", "stator"] })
    .notNull()
    .default("rotor"),
  area_mm2: real("area_mm2"),
  weight_kg_per_m: real("weight_kg_per_m"),
  axial_chord_mm: real("axial_chord_mm"),
  throat_mm: real("throat_mm"),
  trailing_edge_mm: real("trailing_edge_mm"),
  inlet_angle_deg: real("inlet_angle_deg"),
  outlet_angle_deg: real("outlet_angle_deg"),
  points_json: text("points_json"),
  arcs_json: text("arcs_json"),
  extra_specs_json: text("extra_specs_json"),
  created_at: text("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

export const bladeRoots = sqliteTable("dt_blade_roots", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().unique(),
  family: text("family", { enum: ["HG", "TB", "CUSTOM"] }).notNull(),
  top_width_mm: real("top_width_mm").notNull(),
  neck1_width_mm: real("neck1_width_mm").notNull(),
  neck2_width_mm: real("neck2_width_mm"),
  total_height_mm: real("total_height_mm").notNull(),
  flank_angle_deg: real("flank_angle_deg"),
  groove_roughness_rmax_um: real("groove_roughness_rmax_um"),
  dimensions_json: text("dimensions_json"),
  created_at: text("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

export const bladeCombos = sqliteTable(
  "dt_blade_combos",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    label: text("label").notNull().unique(),
    airfoil_id: integer("airfoil_id")
      .notNull()
      .references(() => airfoils.id, { onDelete: "restrict" }),
    root_id: integer("root_id")
      .notNull()
      .references(() => bladeRoots.id, { onDelete: "restrict" }),
    default_root_axial_width_mm: real("default_root_axial_width_mm"),
  },
  (table) => [
    uniqueIndex("dt_blade_combos_airfoil_root_idx").on(
      table.airfoil_id,
      table.root_id
    ),
  ]
);

export const materials = sqliteTable("dt_materials", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().unique(),
  category: text("category", { enum: ["blade", "rotor"] }).notNull(),
  density_kg_m3: real("density_kg_m3").notNull(),
  properties_by_temp_json: text("properties_by_temp_json").notNull(),
});

export const projects = sqliteTable("projects", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().unique(),
  doc_ref: text("doc_ref"),
  model: text("model"),
  client: text("client"),
  topology: text("topology"),
  payload_json: text("payload_json").notNull(),
  updated_at: text("updated_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

export type AirfoilRow = typeof airfoils.$inferSelect;
export type BladeRootRow = typeof bladeRoots.$inferSelect;
export type BladeComboRow = typeof bladeCombos.$inferSelect;
export type MaterialRow = typeof materials.$inferSelect;
export type ProjectRow = typeof projects.$inferSelect;
