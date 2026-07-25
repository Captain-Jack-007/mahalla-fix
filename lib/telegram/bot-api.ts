import { env } from "@/lib/env";

type TelegramResult = { ok: true; result?: unknown } | { ok: false; error_code?: number; description?: string };

export async function callTelegram(method: string, body: unknown): Promise<TelegramResult> {
  if (!env.TELEGRAM_BOT_TOKEN) return { ok: false, description: "bot token missing" };
  try {
    const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body)
    });
    const payload = await response.json() as TelegramResult;
    return payload;
  } catch {
    return { ok: false, description: "network error" };
  }
}

export async function answerCallbackQuery(callbackQueryId: string, text: string) {
  await callTelegram("answerCallbackQuery", { callback_query_id: callbackQueryId, text, show_alert: false });
}

export function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}
