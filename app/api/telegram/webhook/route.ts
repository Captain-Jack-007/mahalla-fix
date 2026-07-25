import { NextResponse } from "next/server";
import { z } from "zod";
import { adminUserIdSet, assertProductionReady, env } from "@/lib/env";
import { jsonError, HttpError } from "@/lib/http";
import { answerCallbackQuery } from "@/lib/telegram/bot-api";
import {
  isTicketActionCallback,
  isApprovalReplyText,
  parseStatusCallback,
  parseTicketActionCallback,
  statusForTicketAction
} from "@/lib/telegram/callbacks";
import {
  approveTicket,
  findTicketByAdminGroupMessage,
  notifyStatusChange,
  updateApprovedPublicationForStatus,
  updateTicketStatus
} from "@/lib/tickets/service";
import {
  sendApprovalReplyInstruction,
  sendHelpMessage,
  sendLanguageSelectMessage,
  sendReportsMessage,
  sendStartMessage
} from "@/lib/telegram/notifications";
import { statusLabelsUz } from "@/lib/tickets/categories";
import { ensureMongoIndexes, getCollections } from "@/lib/db";
import { isBotLocale, parseBotCommand, resolveBotLocale } from "@/lib/telegram/onboarding";
import {
  savedLanguagePreference,
  setTelegramLanguagePreference,
  upsertTelegramBotUser,
  type TelegramBotUserProfile
} from "@/lib/telegram/preferences";
import { shouldSuppressTelegramUpdate } from "@/lib/telegram/update-dedupe";

export const runtime = "nodejs";
export const maxDuration = 30;

const updateSchema = z.object({
  update_id: z.number().int(),
  message: z.object({
    message_id: z.number().int().optional(),
    text: z.string().optional(),
    chat: z.object({ id: z.number(), type: z.string().optional() }),
    from: z.object({
      id: z.number(),
      first_name: z.string().optional(),
      last_name: z.string().optional(),
      username: z.string().optional(),
      language_code: z.string().optional()
    }).optional(),
    reply_to_message: z.object({
      message_id: z.number().int().optional()
    }).optional()
  }).optional(),
  callback_query: z.object({
    id: z.string(),
    data: z.string().optional(),
    from: z.object({
      id: z.number(),
      first_name: z.string().optional(),
      last_name: z.string().optional(),
      username: z.string().optional(),
      language_code: z.string().optional()
    }),
    message: z.object({
      message_id: z.number().int().optional(),
      chat: z.object({ id: z.number(), type: z.string().optional() })
    }).optional()
  }).optional()
});

export async function POST(request: Request) {
  try {
    assertProductionReady();
    verifyWebhookSecret(request);
    const update = updateSchema.parse(await request.json());
    if (await hasProcessedUpdate(update.update_id)) {
      return NextResponse.json({ ok: true, duplicate: true });
    }

    const command = parseBotCommand(update.message?.text);
    if (command && update.message && isPrivateChat(update.message.chat.type)) {
      await processCommand(update.message, command.command);
      await markUpdateProcessed(update.update_id);
      return NextResponse.json({ ok: true });
    }

    if (update.message?.text && isAdminGroupChat(update.message.chat.id)) {
      const handled = await processReplyTextApproval(update.message);
      if (handled) {
        await markUpdateProcessed(update.update_id);
        return NextResponse.json({ ok: true });
      }
    }

    if (update.callback_query?.data) {
      await processCallback({
        id: update.callback_query.id,
        data: update.callback_query.data,
        from: update.callback_query.from,
        chatId: update.callback_query.message?.chat.id
      });
      await markUpdateProcessed(update.update_id);
      return NextResponse.json({ ok: true });
    }
    await markUpdateProcessed(update.update_id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}

async function hasProcessedUpdate(updateId: number): Promise<boolean> {
  await ensureMongoIndexes();
  const { telegramUpdates } = await getCollections();
  const existing = await telegramUpdates.findOne({ updateId });
  return shouldSuppressTelegramUpdate(existing);
}

async function markUpdateProcessed(updateId: number) {
  await ensureMongoIndexes();
  const { telegramUpdates } = await getCollections();
  await telegramUpdates.updateOne(
    { updateId },
    { $set: { processedAt: new Date() }, $setOnInsert: { updateId } },
    { upsert: true }
  );
}

function verifyWebhookSecret(request: Request) {
  if (!env.TELEGRAM_WEBHOOK_SECRET) {
    if (env.NODE_ENV === "production") throw new HttpError(503, "WEBHOOK_SECRET_MISSING", "Webhook secret sozlanmagan");
    return;
  }
  if (request.headers.get("x-telegram-bot-api-secret-token") !== env.TELEGRAM_WEBHOOK_SECRET) {
    throw new HttpError(401, "WEBHOOK_FORBIDDEN", "Webhook so'rovi rad etildi");
  }
}

async function processCommand(
  message: NonNullable<z.infer<typeof updateSchema>["message"]>,
  command: "start" | "help" | "reports" | "language"
) {
  const profile = profileFromTelegramUser(message.from, message.chat.id);
  const user = await upsertTelegramBotUser(profile);
  const locale = resolveBotLocale({
    savedPreference: savedLanguagePreference(user),
    telegramLanguageCode: profile.languageCode
  });

  if (command === "start") {
    logTelegramEvent("start_command_received");
    const result = await sendStartMessage(message.chat.id, { firstName: profile.firstName ?? "", locale });
    logTelegramSendResult(result, "welcome_message_sent");
    return;
  }

  const result = command === "help"
    ? await sendHelpMessage(message.chat.id, locale)
    : command === "reports"
      ? await sendReportsMessage(message.chat.id, locale)
      : await sendLanguageSelectMessage(message.chat.id, locale);
  logTelegramSendResult(result);
}

async function processCallback(callback: {
  id: string;
  data: string;
  from: {
    id: number;
    first_name?: string | undefined;
    last_name?: string | undefined;
    username?: string | undefined;
    language_code?: string | undefined;
  };
  chatId?: number | undefined;
}) {
  if (callback.data.startsWith("language:")) {
    await processLanguageCallback(callback);
    return;
  }

  const adminTelegramUserId = String(callback.from.id);
  if (!adminUserIdSet().has(adminTelegramUserId)) {
    await answerCallbackQuery(callback.id, "Bu amal uchun ruxsat yo'q");
    return;
  }
  if (!callback.chatId || !isAdminGroupChat(callback.chatId)) {
    await answerCallbackQuery(callback.id, "Bu amal faqat operatorlar guruhida bajariladi");
    return;
  }

  if (isTicketActionCallback(callback.data)) {
    const parsed = parseTicketActionCallback(callback.data);
    if (parsed.action === "approve" || parsed.action === "retry_publish") {
      const result = await approveTicket({
        publicTicketId: parsed.publicTicketId,
        adminGroupChatId: String(callback.chatId),
        adminTelegramUserId,
        adminDisplayName: displayName(callback.from),
        source: "callback"
      });
      await answerCallbackQuery(callback.id, approvalAnswer(result.reason));
      return;
    }

    const requestedStatus = statusForTicketAction(parsed.action);
    if (!requestedStatus) {
      await answerCallbackQuery(callback.id, "Bu amal hozircha qo'llab-quvvatlanmaydi");
      return;
    }
    const result = await updateTicketStatus({
      publicTicketId: parsed.publicTicketId,
      requestedStatus,
      telegramAdminUserId: adminTelegramUserId
    });
    if (!result.changed) {
      await answerCallbackQuery(callback.id, result.reason === "duplicate" ? "Holat allaqachon shu qiymatda" : "Bu o'tish ruxsat etilmagan");
      return;
    }
    await answerCallbackQuery(callback.id, `Holat: ${statusLabelsUz[requestedStatus]}`);
    await updateApprovedPublicationForStatus(result.ticket);
    await notifyStatusChange(result);
    return;
  }

  const parsed = parseStatusCallback(callback.data);
  if (parsed.status === "accepted") {
    const result = await approveTicket({
      publicTicketId: parsed.publicTicketId,
      adminGroupChatId: String(callback.chatId),
      adminTelegramUserId,
      adminDisplayName: displayName(callback.from),
      source: "callback"
    });
    await answerCallbackQuery(callback.id, approvalAnswer(result.reason));
    return;
  }
  const result = await updateTicketStatus({
    publicTicketId: parsed.publicTicketId,
    requestedStatus: parsed.status,
    telegramAdminUserId: adminTelegramUserId
  });
  if (!result.changed) {
    await answerCallbackQuery(callback.id, result.reason === "duplicate" ? "Holat allaqachon shu qiymatda" : "Bu o'tish ruxsat etilmagan");
    return;
  }
  await answerCallbackQuery(callback.id, `Holat: ${statusLabelsUz[parsed.status]}`);
  await updateApprovedPublicationForStatus(result.ticket);
  await notifyStatusChange(result);
}

async function processReplyTextApproval(message: NonNullable<z.infer<typeof updateSchema>["message"]>) {
  if (!isApprovalReplyText(message.text)) return false;
  const chatId = String(message.chat.id);
  const senderId = String(message.from?.id ?? "");
  const locale = resolveBotLocale({ savedPreference: null, telegramLanguageCode: message.from?.language_code ?? null });

  if (!adminUserIdSet().has(senderId)) {
    return true;
  }

  const replyMessageId = message.reply_to_message?.message_id;
  if (!replyMessageId) {
    await sendApprovalReplyInstruction(chatId, locale);
    return true;
  }

  const ticket = await findTicketByAdminGroupMessage({ adminGroupChatId: chatId, adminGroupMessageId: replyMessageId });
  if (!ticket) {
    await sendApprovalReplyInstruction(chatId, locale);
    return true;
  }

  await approveTicket({
    publicTicketId: ticket.publicTicketId,
    adminGroupChatId: chatId,
    adminGroupMessageId: replyMessageId,
    adminTelegramUserId: senderId,
    adminDisplayName: displayName(message.from),
    source: "reply_text"
  });
  return true;
}

async function processLanguageCallback(callback: Parameters<typeof processCallback>[0]) {
  const profile = profileFromTelegramUser(callback.from, callback.chatId ?? callback.from.id);
  const user = await upsertTelegramBotUser(profile);
  const currentLocale = resolveBotLocale({
    savedPreference: savedLanguagePreference(user),
    telegramLanguageCode: profile.languageCode
  });

  if (callback.data === "language:select") {
    await answerCallbackQuery(callback.id, currentLocale === "ru" ? "Выберите язык" : "Tilni tanlang");
    const result = await sendLanguageSelectMessage(callback.chatId ?? callback.from.id, currentLocale);
    logTelegramSendResult(result);
    return;
  }

  const requestedLocale = callback.data.replace("language:", "");
  if (!isBotLocale(requestedLocale)) {
    await answerCallbackQuery(callback.id, currentLocale === "ru" ? "Не удалось выбрать язык" : "Tilni tanlab bo'lmadi");
    return;
  }

  await setTelegramLanguagePreference(profile, requestedLocale);
  logTelegramEvent("language_changed", { locale: requestedLocale });
  await answerCallbackQuery(callback.id, requestedLocale === "ru" ? "Язык изменен" : "Til o'zgartirildi");
  const result = await sendStartMessage(callback.chatId ?? callback.from.id, {
    firstName: profile.firstName ?? "",
    locale: requestedLocale
  });
  logTelegramSendResult(result, "welcome_message_sent");
}

function profileFromTelegramUser(
  from: {
    id?: number | undefined;
    first_name?: string | undefined;
    last_name?: string | undefined;
    username?: string | undefined;
    language_code?: string | undefined;
  } | undefined,
  fallbackChatId: number
): TelegramBotUserProfile {
  return {
    telegramUserId: String(from?.id ?? fallbackChatId),
    firstName: from?.first_name ?? null,
    lastName: from?.last_name ?? null,
    username: from?.username ?? null,
    languageCode: from?.language_code ?? null
  };
}

function isPrivateChat(type: string | undefined): boolean {
  return !type || type === "private";
}

function isAdminGroupChat(chatId: number): boolean {
  return Boolean(env.TELEGRAM_ADMIN_CHAT_ID && String(chatId) === env.TELEGRAM_ADMIN_CHAT_ID);
}

function approvalAnswer(reason: string) {
  if (reason === "duplicate") return "Bu murojaat allaqachon qabul qilingan va tasdiqlangan kanalga joylangan.";
  if (reason === "publication_failed") return "Murojaat qabul qilindi, lekin kanalga joylashda xatolik bo'ldi.";
  if (reason === "invalid_transition") return "Bu o'tish ruxsat etilmagan";
  return "Murojaat qabul qilindi";
}

function displayName(from: { first_name?: string | undefined; last_name?: string | undefined } | undefined): string | null {
  const name = [from?.first_name, from?.last_name].filter(Boolean).join(" ").trim();
  return name || null;
}

function logTelegramSendResult(result: { ok: boolean; description?: string }, successEvent?: string) {
  if (result.ok) {
    if (successEvent) logTelegramEvent(successEvent);
    return;
  }
  logTelegramEvent("telegram_send_failed", { error: result.description ?? "Telegram send failed" });
}

function logTelegramEvent(event: string, extra?: Record<string, string>) {
  console.info(JSON.stringify({ event, ...extra }));
}
