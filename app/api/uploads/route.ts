import { NextResponse } from "next/server";
import { requireUserFromRequest } from "@/lib/auth/session";
import { jsonError, HttpError } from "@/lib/http";
import { uploadImageToStorage } from "@/lib/storage/blob";
import { assertProductionReady } from "@/lib/env";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    assertProductionReady();
    const user = await requireUserFromRequest(request);
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new HttpError(400, "UPLOAD_MISSING", "Rasm fayli yuborilmadi");
    const upload = await uploadImageToStorage(file, user.id);
    return NextResponse.json(upload);
  } catch (error) {
    return jsonError(error);
  }
}
