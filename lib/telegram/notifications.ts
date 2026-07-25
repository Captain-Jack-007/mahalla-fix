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

type TelegramSendResult = Awaited<ReturnType<typeof callTelegram>>;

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

export function statusButtons(publicTicketId: string, status: TicketStatus, publicationFailed = false) {
  if (publicationFailed) {
    return [[{ text: "🔁 Qayta yuborish", callback_data: `ticket:retry_publish:${publicTicketId}` }]];
  }
  if (status === "submitted") {
    return [
      [{ text: "✅ Qabul qilindi", callback_data: `ticket:approve:${publicTicketId}` }],
      [{ text: "✏️ Tahrirlash", callback_data: `ticket:edit:${publicTicketId}` }],
      [{ text: "❌ Rad etildi", callback_data: `ticket:reject:${publicTicketId}` }]
    ];
  }
  if (status === "accepted") {
    return [
      [{ text: "👷 Mas'ulga biriktirish", callback_data: `ticket:progress:${publicTicketId}` }],
      [{ text: "🚧 Jarayonda", callback_data: `ticket:progress:${publicTicketId}` }],
      [{ text: "✅ Hal qilindi", callback_data: `ticket:resolve:${publicTicketId}` }]
    ];
  }
  return allowedStatusTransitions[status].map((nextStatus) => {
    const action = nextStatus === "resolved" ? "resolve" : nextStatus === "in_progress" ? "progress" : nextStatus === "rejected" ? "reject" : "approve";
    return [{ text: statusLabelsUz[nextStatus], callback_data: `ticket:${action}:${publicTicketId}` }];
  });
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

export async function notifyCitizenAccepted(telegramUserId: string, publicTicketId: string, locale: BotLocale = "uz") {
  const text = locale === "ru"
    ? [
      "✅ <b>Ваше обращение принято.</b>",
      "",
      `Номер обращения: ${escapeHtml(publicTicketId)}`,
      "Статус: Принято",
      "",
      "Мы уведомим вас при изменении статуса."
    ].join("\n")
    : [
      "✅ <b>Murojaatingiz qabul qilindi.</b>",
      "",
      `Murojaat raqami: ${escapeHtml(publicTicketId)}`,
      "Holat: Qabul qilindi",
      "",
      "Holat o'zgarganda sizga xabar beramiz."
    ].join("\n");
  const result = await callTelegram("sendMessage", {
    chat_id: telegramUserId,
    text,
    parse_mode: "HTML"
  });
  return result.ok
    ? { sent: true, error: null }
    : { sent: false, error: result.description ?? "Telegram citizen notification failed" };
}

export async function sendApprovalReplyInstruction(chatId: string | number, locale: BotLocale = "uz") {
  const text = locale === "ru"
    ? "Чтобы подтвердить обращение, отправьте «Принято» в ответ на сообщение с обращением."
    : "Tasdiqlash uchun “Qabul qilindi” xabarini murojaat xabariga javob sifatida yuboring.";
  return callTelegram("sendMessage", {
    chat_id: chatId,
    text
  });
}

export async function publishApprovedTicketToChannel(input: {
  chatId: string;
  ticket: PublicTicketForTelegram;
  status: TicketStatus;
}) {
  const text = formatApprovedChannelPost(input.ticket, input.status);
  if (isSafePublicPhotoUrl(input.ticket.imageUrl)) {
    const photoResult = await callTelegram("sendPhoto", {
      chat_id: input.chatId,
      photo: input.ticket.imageUrl,
      caption: text,
      parse_mode: "HTML"
    });
    if (photoResult.ok) {
      return publicationResult(photoResult, "photo");
    }
  }

  const messageText = [
    text,
    "",
    `📷 Rasm: ${escapeHtml(input.ticket.imageUrl)}`
  ].join("\n");
  const textResult = await callTelegram("sendMessage", {
    chat_id: input.chatId,
    text: messageText,
    parse_mode: "HTML",
    disable_web_page_preview: false
  });
  return publicationResult(textResult, "text");
}

export async function editApprovedChannelPost(input: {
  chatId: string;
  messageId: number;
  messageType: "photo" | "text";
  ticket: PublicTicketForTelegram;
  status: TicketStatus;
}) {
  const text = formatApprovedChannelPost(input.ticket, input.status);
  return input.messageType === "photo"
    ? callTelegram("editMessageCaption", {
      chat_id: input.chatId,
      message_id: input.messageId,
      caption: text,
      parse_mode: "HTML"
    })
    : callTelegram("editMessageText", {
      chat_id: input.chatId,
      message_id: input.messageId,
      text: text,
      parse_mode: "HTML",
      disable_web_page_preview: false
    });
}

export async function updateAdminTicketMessage(input: {
  chatId: string;
  messageId: number;
  ticket: PublicTicketForTelegram;
  status: TicketStatus;
  approvedByName?: string | null;
  publicationStatus?: string | null;
}) {
  const caption = [
    formatAdminTicket({ ...input.ticket, status: input.status }),
    "",
    input.status === "accepted" ? "✅ <b>Qabul qilindi</b>" : "",
    input.approvedByName ? `Tasdiqlagan operator: ${escapeHtml(input.approvedByName)}` : "",
    input.publicationStatus === "published" ? "Tasdiqlangan kanalga joylandi." : "",
    input.publicationStatus === "failed" ? "⚠️ Murojaat qabul qilindi, lekin tasdiqlangan kanalga joylash muvaffaqiyatsiz tugadi." : ""
  ].filter(Boolean).join("\n");
  return callTelegram("editMessageCaption", {
    chat_id: input.chatId,
    message_id: input.messageId,
    caption,
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: statusButtons(input.ticket.publicTicketId, input.status, input.publicationStatus === "failed")
    }
  });
}

export type PublicTicketForTelegram = {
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
  resolvedAt?: Date | null;
  status?: TicketStatus;
};

export function formatApprovedChannelPost(ticket: PublicTicketForTelegram, status: TicketStatus): string {
  const department = departmentForCategory(ticket.category);
  const statusIcon = status === "resolved" ? "✅" : status === "in_progress" ? "🚧" : "📌";
  const lines = [
    "✅ <b>QABUL QILINGAN MUROJAAT</b>",
    "",
    `🎫 <b>Murojaat:</b> ${escapeHtml(ticket.publicTicketId)}`,
    ticket.address ? `📍 <b>Hudud:</b> ${escapeHtml(ticket.address)}` : "",
    `🏷 <b>Toifa:</b> ${escapeHtml(department.categoryLabelUz)}`,
    `⚠️ <b>Muhimlik:</b> ${escapeHtml(severityLabelsUz[ticket.severity])}`,
    "",
    escapeHtml(ticket.description),
    "",
    `${statusIcon} <b>Holat:</b> ${escapeHtml(statusLabelsUz[status])}`,
    `📅 <b>Sana:</b> ${formatDateUz(ticket.createdAt)}`,
    status === "resolved" && ticket.resolvedAt ? `📅 <b>Hal qilingan sana:</b> ${formatDateUz(ticket.resolvedAt)}` : "",
    `🗺 <b>Xarita:</b> ${escapeHtml(mapLink(ticket.latitude, ticket.longitude))}`
  ];
  return lines.filter(Boolean).join("\n");
}

export function isSafePublicPhotoUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    if (parsed.username || parsed.password) return false;
    return /\.(jpe?g|png|webp)(?:$|\?)/i.test(parsed.pathname + parsed.search);
  } catch {
    return false;
  }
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

function publicationResult(result: TelegramSendResult, type: "photo" | "text") {
  const maybeMessage = result.ok ? result.result as { message_id?: number } | undefined : undefined;
  return result.ok
    ? { ok: true as const, messageId: maybeMessage?.message_id ?? null, messageType: type, errorCode: null, errorDescription: null }
    : {
      ok: false as const,
      messageId: null,
      messageType: type,
      errorCode: result.error_code ? String(result.error_code) : "TELEGRAM_PUBLICATION_FAILED",
      errorDescription: result.description ?? "Telegram publication failed"
    };
}

function formatDateUz(date: Date): string {
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${day}.${month}.${date.getFullYear()}`;
}

function mapLink(latitude: number, longitude: number): string {
  return `https://www.google.com/maps?q=${latitude},${longitude}`;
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
