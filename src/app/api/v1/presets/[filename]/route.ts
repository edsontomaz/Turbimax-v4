import { readFile } from "node:fs/promises";
import path from "node:path";

import { NextResponse } from "next/server";

const PRESETS_DIR = path.join(process.cwd(), "presets");

export async function GET(
  _req: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  if (
    !filename ||
    filename.includes("/") ||
    filename.includes("\\") ||
    filename.includes("..") ||
    !filename.endsWith(".tmx.json")
  ) {
    return NextResponse.json({ detail: "Nome de preset inválido." }, { status: 400 });
  }

  try {
    const content = await readFile(path.join(PRESETS_DIR, filename), "utf-8");
    return NextResponse.json(JSON.parse(content));
  } catch {
    return NextResponse.json({ detail: "Preset não encontrado." }, { status: 404 });
  }
}
