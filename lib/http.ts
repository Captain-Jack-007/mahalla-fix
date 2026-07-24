import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ProductionConfigError } from "./env";

export class HttpError extends Error {
  constructor(public readonly statusCode: number, public readonly code: string, message: string) {
    super(message);
  }
}

export function jsonError(error: unknown) {
  if (error instanceof ZodError) {
    return NextResponse.json({ error: "VALIDATION_FAILED", message: "Yuborilgan ma'lumotlar noto'g'ri" }, { status: 400 });
  }
  if (error instanceof HttpError) {
    return NextResponse.json({ error: error.code, message: error.message }, { status: error.statusCode });
  }
  if (error instanceof ProductionConfigError) {
    return NextResponse.json({
      error: "PRODUCTION_CONFIG_INVALID",
      message: error.message
    }, { status: 503 });
  }
  console.error(error);
  return NextResponse.json({ error: "INTERNAL_ERROR", message: "Serverda vaqtinchalik xatolik yuz berdi" }, { status: 500 });
}
