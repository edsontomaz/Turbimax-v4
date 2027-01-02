import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle as drizzleSQLite } from "drizzle-orm/better-sqlite3";
import { drizzle as drizzlePG } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as pgTables from "./schema";
import * as localTables from "./sqliteSchema";

function openSQLite() {
  const file = path.resolve(process.env.DATABASE_PATH ?? "./data/SteamSizedb.db");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  // Existing local catalogs predate the optional cascade dimensions.
  sqlite.transaction(() => {
    const columns = sqlite.pragma("table_info(dt_airfoils)") as {name:string}[];
    if (!columns.length) return;
    for (const name of ["axial_chord_mm","throat_mm","trailing_edge_mm","inlet_angle_deg","outlet_angle_deg"]) {
      if (!columns.some(c => c.name === name)) sqlite.exec("ALTER TABLE dt_airfoils ADD COLUMN " + name + " REAL");
    }
  }).immediate();
  return sqlite;
}

const url = process.env.DATABASE_URL;
export const sqlite = url ? null : openSQLite();
const pg = url ? postgres(url, { max: 5, idle_timeout: 20 }) : null;

// Restrinja o adaptador às operações assíncronas comuns aos dois dialetos.
// Tabelas e conexão são sempre selecionadas juntas.
type Tables = typeof localTables;
type Operations = Pick<ReturnType<typeof drizzlePG>, "select" | "insert" | "update" | "delete">;
export const db: Operations = pg ? drizzlePG(pg) : drizzleSQLite(sqlite!) as unknown as Operations;
export const { airfoils, bladeRoots, bladeCombos, materials, projects } =
  (pg ? pgTables : localTables as unknown as Pick<typeof pgTables, keyof Tables>);
