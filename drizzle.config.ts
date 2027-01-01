import { defineConfig } from "drizzle-kit";

const url = process.env.DATABASE_URL;
export default url ? defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle/pg",
  dialect: "postgresql",
  schemaFilter: ["dt_"],
  dbCredentials: { url },
}) : defineConfig({
  schema: "./src/db/sqliteSchema.ts",
  out: "./drizzle",
  dialect: "sqlite",
  dbCredentials: { url: process.env.DATABASE_PATH ?? "./data/SteamSizedb.db" },
});
