import { NextResponse } from "next/server";
import { requireUserFromRequest } from "@/lib/auth/session";
import { jsonError } from "@/lib/http";
import { createTicket, ticketToDto } from "@/lib/tickets/service";
import { createTicketSchema } from "@/lib/tickets/schemas";
import { assertProductionReady } from "@/lib/env";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return import("./my/route").then((module) => module.GET(request));
}

export async function POST(request: Request) {
  try {
    assertProductionReady();
    const user = await requireUserFromRequest(request);
    const body = createTicketSchema.parse(await request.json());
    const result = await createTicket(user.id, body);
    return NextResponse.json({ ticket: ticketToDto(result.ticket), idempotent: result.idempotent });
  } catch (error) {
    return jsonError(error);
  }
}
