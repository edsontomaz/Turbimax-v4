import { NextResponse } from "next/server";

import { SteamProperties } from "@/lib/turbine";

export async function GET() {
  return NextResponse.json(SteamProperties.saturation_curves());
}
