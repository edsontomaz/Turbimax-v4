import { readdir } from "node:fs/promises";
import path from "node:path";

import { NextResponse } from "next/server";

const PRESETS_DIR = path.join(process.cwd(), "presets");

export async function GET() {
  try {
    const files = await readdir(PRESETS_DIR);
    const presets = files.filter((f) => f.endsWith(".tmx.json")).sort();
    return NextResponse.json({ presets });
  } catch {
    return NextResponse.json({ presets: [] });
  }
}
