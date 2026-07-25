import { z } from "zod";
import { ticketStatusSchema } from "@/lib/tickets/categories";

export const callbackDataSchema = z.string().regex(/^ticket_status:MF-\d{4}-\d{6}:(submitted|accepted|in_progress|resolved|rejected)$/);
export const ticketActionCallbackSchema = z.string().regex(/^ticket:(approve|edit|reject|progress|resolve|retry_publish):MF-\d{4}-\d{6}$/);

export type TicketCallbackAction = "approve" | "edit" | "reject" | "progress" | "resolve" | "retry_publish";

export function parseStatusCallback(data: string) {
  callbackDataSchema.parse(data);
  const [, publicTicketId, status] = data.split(":");
  if (!publicTicketId || !status) throw new Error("Malformed callback data");
  return { publicTicketId, status: ticketStatusSchema.parse(status) };
}

export function parseTicketActionCallback(data: string): { action: TicketCallbackAction; publicTicketId: string } {
  ticketActionCallbackSchema.parse(data);
  const [, action, publicTicketId] = data.split(":");
  if (!isTicketCallbackAction(action) || !publicTicketId) throw new Error("Malformed ticket action callback");
  return { action, publicTicketId };
}

export function statusForTicketAction(action: TicketCallbackAction) {
  if (action === "reject") return "rejected";
  if (action === "progress") return "in_progress";
  if (action === "resolve") return "resolved";
  return null;
}

export function isTicketActionCallback(data: string): boolean {
  return ticketActionCallbackSchema.safeParse(data).success;
}

export function normalizeApprovalReplyText(text: string | undefined): string {
  return (text ?? "")
    .replace(/[‘’`´]/g, "'")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("ru-RU");
}

export function isApprovalReplyText(text: string | undefined): boolean {
  const normalized = normalizeApprovalReplyText(text);
  return normalized === "qabul qilindi" || normalized === "принято";
}

function isTicketCallbackAction(value: unknown): value is TicketCallbackAction {
  return value === "approve" || value === "edit" || value === "reject" || value === "progress" || value === "resolve" || value === "retry_publish";
}
