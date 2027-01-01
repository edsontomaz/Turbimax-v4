import Database from "better-sqlite3";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("Configure DATABASE_URL para a importação.");
const sqlite = new Database(process.env.DATABASE_PATH ?? "./data/SteamSizedb.db", {
  readonly: true, fileMustExist: true,
});
const pg = postgres(url, { max: 1 });
const tables = ["dt_airfoils", "dt_blade_roots", "dt_blade_combos", "dt_materials", "projects"];

async function migrate() {
  sqlite.exec("BEGIN");
  await pg.begin(async sql => {
    await sql`set local time zone 'UTC'`;
    for (const name of tables) {
      const table = sql("dt_." + name);
      await sql`lock table ${table} in access exclusive mode`;
      const existing = await sql`select id from ${table} limit 1`;
      if (existing.length) throw new Error("Destino deve estar vazio antes do seed: " + name);
      const rows = sqlite.prepare("SELECT * FROM " + name + " ORDER BY id").all() as Record<string, string | number | null>[];
      for (const row of rows) {
        const fields = Object.keys(row);
        // Preserve a representação numérica original e evite serializar JSON duas vezes.
        const values = fields.map((field, index) => {
          const param = "$" + (index + 1);
          return field.endsWith("_json") ? param + "::text::jsonb" : param;
        });
        if (fields.some(field => !/^[a-z][a-z0-9_]*$/.test(field))) {
          throw new Error("Nome de coluna SQLite inválido.");
        }
        await sql.unsafe(
          "INSERT INTO dt_." + name + " (" + fields.join(",") + ") VALUES (" + values.join(",") + ")",
          Object.values(row)
        );
      }
      const next = Number(rows.at(-1)?.id ?? 0) + 1;
      if (!Number.isSafeInteger(next)) throw new Error("ID inválido");
      await sql.unsafe("ALTER SEQUENCE dt_." + name + "_id_seq RESTART WITH " + next);
      console.log(name, rows.length);
    }
  });
}

migrate().catch(error => {
  console.error(error);
  process.exitCode = 1;
}).finally(async () => {
  sqlite.close();
  await pg.end();
});
