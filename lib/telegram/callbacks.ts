import { z } from "zod";
import { ticketStatusSchema } from "@/lib/tickets/categories";

export const callbackDataSchema = z.string().regex(/^ticket_status:MF-\d{4}-\d{6}:(submitted|accepted|in_progress|resolved|rejected)$/);

export function parseStatusCallback(data: string) {
  callbackDataSchema.parse(data);
  const [, publicTicketId, status] = data.split(":");
  if (!publicTicketId || !status) throw new Error("Malformed callback data");
  return { publicTicketId, status: ticketStatusSchema.parse(status) };
}
