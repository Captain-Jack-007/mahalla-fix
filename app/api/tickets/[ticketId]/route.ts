import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUserFromRequest } from "@/lib/auth/session";
import { jsonError } from "@/lib/http";
import { getUserTicket, ticketToDto } from "@/lib/tickets/service";
import { assertProductionReady } from "@/lib/env";

export const runtime = "nodejs";

const paramsSchema = z.object({ ticketId: z.string().regex(/^MF-\d{4}-\d{6}$/) });

export async function GET(request: Request, context: { params: Promise<{ ticketId: string }> }) {
  try {
    assertProductionReady();
    const user = await requireUserFromRequest(request);
    const params = paramsSchema.parse(await context.params);
    const ticket = await getUserTicket(user.id, params.ticketId);
    return NextResponse.json({ ticket: ticketToDto(ticket) });
  } catch (error) {
    return jsonError(error);
  }
}
