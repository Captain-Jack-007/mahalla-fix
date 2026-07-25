import crypto from "node:crypto";
import { z, ZodError } from "zod";

const telegramUserSchema = z.object({
  id: z.number().int(),
  first_name: z.string().optional(),
  last_name: z.string().optional(),
  username: z.string().optional(),
  language_code: z.string().optional()
});

export type ValidatedTelegramUser = {
  telegramUserId: string;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  languageCode: string | null;
};

export class TelegramInitDataError extends Error {
  constructor(
    public readonly reason: "malformed" | "signature_invalid" | "expired",
    message: string
  ) {
    super(message);
    this.name = "TelegramInitDataError";
  }
}

export function validateTelegramInitData(input: {
  initData: string;
  botToken: string;
  maxAgeSeconds: number;
  now?: Date;
}): ValidatedTelegramUser {
  const params = new URLSearchParams(input.initData);
  const hash = params.get("hash");
  const authDateRaw = params.get("auth_date");
  const userRaw = params.get("user");
  if (!hash || !authDateRaw || !userRaw) {
    throw new TelegramInitDataError("malformed", "Telegram initData to'liq emas");
  }

  params.delete("hash");
  const dataCheckString = Array.from(params.entries())
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

  const secret = crypto.createHmac("sha256", "WebAppData").update(input.botToken).digest();
  const expectedHash = crypto.createHmac("sha256", secret).update(dataCheckString).digest("hex");
  if (!safeHexEqual(hash, expectedHash)) {
    throw new TelegramInitDataError("signature_invalid", "Telegram imzosi haqiqiy emas");
  }

  const authDateSeconds = Number(authDateRaw);
  const nowSeconds = Math.floor((input.now ?? new Date()).getTime() / 1000);
  if (!Number.isInteger(authDateSeconds)) {
    throw new TelegramInitDataError("malformed", "Telegram auth_date noto'g'ri");
  }
  if (nowSeconds - authDateSeconds > input.maxAgeSeconds) {
    throw new TelegramInitDataError("expired", "Telegram sessiyasi eskirgan");
  }

  let user;
  try {
    user = telegramUserSchema.parse(JSON.parse(userRaw));
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof ZodError) {
      throw new TelegramInitDataError("malformed", "Telegram user ma'lumoti noto'g'ri");
    }
    throw error;
  }
  return {
    telegramUserId: String(user.id),
    firstName: user.first_name ?? null,
    lastName: user.last_name ?? null,
    username: user.username ?? null,
    languageCode: user.language_code ?? null
  };
}

function safeHexEqual(left: string, right: string): boolean {
  if (!/^[a-f0-9]+$/i.test(left) || left.length !== right.length) return false;
  const leftBuffer = Buffer.from(left, "hex");
  const rightBuffer = Buffer.from(right, "hex");
  return leftBuffer.length === rightBuffer.length && crypto.timingSafeEqual(leftBuffer, rightBuffer);
}
