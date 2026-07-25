import { NextResponse } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { requireUserFromRequest } from "@/lib/auth/session";
import { jsonError, HttpError } from "@/lib/http";
import { buildClientUploadTokenOptions, parseClientUploadPayload } from "@/lib/storage/blob";
import { assertProductionReady } from "@/lib/env";

export const runtime = "nodejs";
export const maxDuration = 15;

export async function GET() {
  return NextResponse.json({
    error: "METHOD_NOT_ALLOWED",
    message: "Upload faqat POST orqali bajariladi"
  }, {
    status: 405,
    headers: { allow: "POST" }
  });
}

export async function POST(request: Request) {
  try {
    assertProductionReady();
    await requireUserFromRequest(request);
    const body = await parseUploadBody(request);
    const response = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const payload = parseClientUploadPayload(clientPayload);
        return buildClientUploadTokenOptions(pathname, payload.contentType);
      }
    });
    return NextResponse.json(response);
  } catch (error) {
    return jsonError(error);
  }
}

async function parseUploadBody(request: Request): Promise<HandleUploadBody> {
  try {
    return await request.json() as HandleUploadBody;
  } catch {
    throw new HttpError(400, "INVALID_REQUEST", "Upload so'rovi noto'g'ri");
  }
}
