import { NextResponse } from "next/server";
import { z } from "zod";
import { adminUserIdSet, assertProductionReady, env } from "@/lib/env";
import { jsonError, HttpError } from "@/lib/http";
import { answerCallbackQuery } from "@/lib/telegram/bot-api";
import { parseStatusCallback } from "@/lib/telegram/callbacks";
import { notifyStatusChange, updateTicketStatus } from "@/lib/tickets/service";
import { sendHelpMessage, sendStartMessage } from "@/lib/telegram/notifications";
import { statusLabelsUz } from "@/lib/tickets/categories";
import { ensureMongoIndexes, getCollections } from "@/lib/db";

export const runtime = "nodejs";
export const maxDuration = 30;

const updateSchema = z.object({
  update_id: z.number().int(),
  message: z.object({
    text: z.string().optional(),
    chat: z.object({ id: z.number() })
  }).optional(),
  callback_query: z.object({
    id: z.string(),
    data: z.string().optional(),
    from: z.object({ id: z.number() })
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

    if (update.message?.text === "/start") {
      await sendStartMessage(update.message.chat.id);
      await markUpdateProcessed(update.update_id);
      return NextResponse.json({ ok: true });
    }
    if (update.message?.text === "/help") {
      await sendHelpMessage(update.message.chat.id);
      await markUpdateProcessed(update.update_id);
      return NextResponse.json({ ok: true });
    }
    if (update.callback_query?.data) {
      await processCallback({
        id: update.callback_query.id,
        data: update.callback_query.data,
        from: update.callback_query.from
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
  return Boolean(existing);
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

async function processCallback(callback: { id: string; data: string; from: { id: number } }) {
  const adminTelegramUserId = String(callback.from.id);
  if (!adminUserIdSet().has(adminTelegramUserId)) {
    await answerCallbackQuery(callback.id, "Bu amal uchun ruxsat yo'q");
    return;
  }
  const parsed = parseStatusCallback(callback.data);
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
  await notifyStatusChange(result);
}
