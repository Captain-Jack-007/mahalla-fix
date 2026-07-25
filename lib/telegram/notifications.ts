import {
  departmentForCategory,
  severityLabelsUz,
  statusLabelsUz,
  type TicketCategory,
  type TicketSeverity,
  type TicketStatus
} from "@/lib/tickets/categories";
import { allowedStatusTransitions } from "@/lib/tickets/status-machine";
import { env } from "@/lib/env";
import { callTelegram, escapeHtml } from "./bot-api";
import {
  buildHelpMessage,
  buildLanguageSelectMessage,
  buildReportsMessage,
  buildWelcomeMessage,
  type BotLocale
} from "./onboarding";

export async function sendStartMessage(chatId: number, input: { firstName: string; locale: BotLocale }) {
  const message = buildWelcomeMessage(input);
  return callTelegram("sendMessage", {
    chat_id: chatId,
    text: message.text,
    parse_mode: "HTML",
    reply_markup: message.reply_markup
  });
}

export async function sendHelpMessage(chatId: number, locale: BotLocale) {
  const message = buildHelpMessage({ locale });
  return callTelegram("sendMessage", {
    chat_id: chatId,
    text: message.text,
    parse_mode: "HTML",
    reply_markup: message.reply_markup
  });
}

export async function sendReportsMessage(chatId: number, locale: BotLocale) {
  const message = buildReportsMessage({ locale });
  return callTelegram("sendMessage", {
    chat_id: chatId,
    text: message.text,
    parse_mode: "HTML",
    reply_markup: message.reply_markup
  });
}

export async function sendLanguageSelectMessage(chatId: number, locale: BotLocale) {
  const message = buildLanguageSelectMessage(locale);
  return callTelegram("sendMessage", {
    chat_id: chatId,
    text: message.text,
    parse_mode: "HTML",
    reply_markup: message.reply_markup
  });
}

export async function sendAdminTicketMessage(ticket: {
  publicTicketId: string;
  imageUrl: string;
  category: TicketCategory;
  severity: TicketSeverity;
  description: string;
  aiConfidence: number | null;
  address: string | null;
  latitude: number;
  longitude: number;
  createdAt: Date;
  status?: TicketStatus;
}) {
  if (!env.TELEGRAM_ADMIN_CHAT_ID) {
    return { delivered: false, messageId: null, error: "TELEGRAM_ADMIN_CHAT_ID is not configured" };
  }
  const caption = formatAdminTicket(ticket);
  const reply_markup = {
    inline_keyboard: statusButtons(ticket.publicTicketId, ticket.status ?? "submitted")
  };
  const result = await callTelegram("sendPhoto", {
    chat_id: env.TELEGRAM_ADMIN_CHAT_ID,
    photo: ticket.imageUrl,
    caption,
    parse_mode: "HTML",
    reply_markup
  });
  const maybeMessage = result.ok ? result.result as { message_id?: number } | undefined : undefined;
  return result.ok
    ? { delivered: true, messageId: maybeMessage?.message_id ?? null, error: null }
    : { delivered: false, messageId: null, error: result.description ?? "Telegram admin delivery failed" };
}

function statusButtons(publicTicketId: string, status: TicketStatus) {
  const labels: Record<TicketStatus, string> = {
    submitted: "Yuborildi",
    accepted: "Qabul qilish",
    in_progress: "Jarayonda",
    resolved: "Hal qilindi",
    rejected: "Rad etish"
  };
  return allowedStatusTransitions[status].map((nextStatus) => [
    { text: labels[nextStatus], callback_data: `ticket_status:${publicTicketId}:${nextStatus}` }
  ]);
}

export async function notifyCitizenStatus(telegramUserId: string, publicTicketId: string, status: TicketStatus) {
  const result = await callTelegram("sendMessage", {
    chat_id: telegramUserId,
    text: [
      "<b>Murojaatingiz yangilandi</b>",
      "",
      `Ticket: ${escapeHtml(publicTicketId)}`,
      `Yangi holat: ${escapeHtml(statusLabelsUz[status])}`,
      "",
      escapeHtml(statusDescription(status))
    ].join("\n"),
    parse_mode: "HTML"
  });
  return result.ok
    ? { sent: true, error: null }
    : { sent: false, error: result.description ?? "Telegram citizen notification failed" };
}

function formatAdminTicket(ticket: Parameters<typeof sendAdminTicketMessage>[0]) {
  const department = departmentForCategory(ticket.category);
  const confidence = typeof ticket.aiConfidence === "number" ? `${Math.round(ticket.aiConfidence * 100)}%` : "Qo'lda";
  return [
    `<b>${escapeHtml(severityLabelsUz[ticket.severity])}</b> xavf`,
    "",
    `<b>Ticket:</b> ${escapeHtml(ticket.publicTicketId)}`,
    `<b>Kategoriya:</b> ${escapeHtml(department.categoryLabelUz)}`,
    `<b>Mas'ul xizmat:</b> ${escapeHtml(department.nameUz)}`,
    `<b>AI ishonchliligi:</b> ${confidence}`,
    ticket.address ? `<b>Manzil:</b> ${escapeHtml(ticket.address)}` : "",
    "",
    "<b>Tavsif:</b>",
    escapeHtml(ticket.description),
    "",
    `<b>Koordinata:</b> ${ticket.latitude.toFixed(6)}, ${ticket.longitude.toFixed(6)}`,
    `<b>Xarita:</b> ${escapeHtml(`https://www.google.com/maps?q=${ticket.latitude},${ticket.longitude}`)}`,
    `<b>Yaratildi:</b> ${ticket.createdAt.toISOString()}`
  ].filter(Boolean).join("\n");
}

function statusDescription(status: TicketStatus): string {
  return {
    submitted: "Murojaatingiz tizimga yuborildi.",
    accepted: "Mas'ul xizmat murojaatingizni qabul qildi.",
    in_progress: "Mas'ul xizmat murojaat bo'yicha ish boshladi.",
    resolved: "Murojaat bo'yicha ish yakunlandi.",
    rejected: "Murojaat ko'rib chiqilib rad etildi."
  }[status];
}
