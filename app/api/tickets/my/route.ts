import { NextResponse } from "next/server";
import { requireUserFromRequest } from "@/lib/auth/session";
import { jsonError } from "@/lib/http";
import { listUserTickets, ticketToDto } from "@/lib/tickets/service";
import { assertProductionReady } from "@/lib/env";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    assertProductionReady();
    const user = await requireUserFromRequest(request);
    const tickets = await listUserTickets(user.id);
    return NextResponse.json({ tickets: tickets.map(ticketToDto) });
  } catch (error) {
    return jsonError(error);
  }
}
