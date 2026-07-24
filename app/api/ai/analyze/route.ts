import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { requireUserFromRequest } from "@/lib/auth/session";
import { analyzeIncident } from "@/lib/ai/provider";
import { assertProductionReady } from "@/lib/env";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    assertProductionReady();
    await requireUserFromRequest(request);
    const analysis = await analyzeIncident(await request.json());
    return NextResponse.json(analysis);
  } catch (error) {
    return jsonError(error);
  }
}
