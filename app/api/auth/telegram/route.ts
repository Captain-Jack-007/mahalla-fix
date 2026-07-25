import { NextResponse } from "next/server";
import { z } from "zod";
import { assertProductionReady, env } from "@/lib/env";
import { jsonError, HttpError } from "@/lib/http";
import { issueSession, upsertTelegramUser } from "@/lib/auth/session";
import { TelegramInitDataError, validateTelegramInitData } from "@/lib/auth/validate-init-data";

export const runtime = "nodejs";

const bodySchema = z.object({
  initData: z.string().optional(),
  devMock: z.boolean().optional()
});

export async function POST(request: Request) {
  try {
    assertProductionReady();
    logAuthStage("auth_request_received");
    const body = await parseAuthBody(request);
    logAuthStage("auth_payload_parsed");
    let telegramUser;
    if (body.devMock === true) {
      if (env.NODE_ENV === "production" || !env.ENABLE_DEV_AUTH_MOCK) {
        throw logAndCreateAuthError("auth_payload_parsed", 401, "DEV_AUTH_DISABLED", "Development mock auth o'chirilgan");
      }
      telegramUser = {
        telegramUserId: env.DEV_AUTH_TELEGRAM_USER_ID,
        firstName: "Demo",
        lastName: "Citizen",
        username: null,
        languageCode: "uz"
      };
    } else {
      if (!env.TELEGRAM_BOT_TOKEN) throw logAndCreateAuthError("telegram_validation_started", 503, "BOT_NOT_CONFIGURED", "Telegram bot token sozlanmagan");
      if (!body.initData) throw logAndCreateAuthError("auth_payload_parsed", 400, "TELEGRAM_INIT_DATA_MISSING", "Telegram initData yuborilishi kerak");
      telegramUser = validateTelegramData(body.initData);
    }
    logAuthStage("mongodb_user_upsert_started");
    const user = await upsertAuthUser(telegramUser);
    logAuthStage("mongodb_user_upsert_succeeded");
    logAuthStage("session_creation_started");
    const token = await createAuthSession(user.id);
    logAuthStage("session_creation_succeeded");
    const response = NextResponse.json({
      token,
      user: {
        id: user.id,
        telegramUserId: user.telegramUserId,
        firstName: user.firstName,
        lastName: user.lastName,
        username: user.username,
        languageCode: user.languageCode
      }
    });
    response.cookies.set("mahalla_session", token, {
      httpOnly: true,
      sameSite: "lax",
      secure: env.NODE_ENV === "production",
      maxAge: env.TELEGRAM_AUTH_MAX_AGE_SECONDS,
      path: "/"
    });
    return response;
  } catch (error) {
    return jsonError(error);
  }
}

async function parseAuthBody(request: Request): Promise<z.infer<typeof bodySchema>> {
  try {
    const json = await request.json();
    return bodySchema.parse(json);
  } catch (error) {
    throw logAndCreateAuthError("auth_payload_parsed", 400, "INVALID_REQUEST", "So'rov tanasi noto'g'ri");
  }
}

function validateTelegramData(initData: string) {
  logAuthStage("telegram_validation_started");
  try {
    const user = validateTelegramInitData({
      initData,
      botToken: env.TELEGRAM_BOT_TOKEN ?? "",
      maxAgeSeconds: env.TELEGRAM_AUTH_MAX_AGE_SECONDS
    });
    logAuthStage("telegram_validation_succeeded");
    return user;
  } catch (error) {
    if (error instanceof TelegramInitDataError) {
      if (error.reason === "malformed") {
        throw logAndCreateAuthError("telegram_validation_started", 400, "INVALID_TELEGRAM_DATA", "Telegram initData formati noto'g'ri", error);
      }
      if (error.reason === "signature_invalid") {
        throw logAndCreateAuthError("telegram_validation_started", 401, "TELEGRAM_SIGNATURE_INVALID", "Telegram imzosi haqiqiy emas", error);
      }
      throw logAndCreateAuthError("telegram_validation_started", 401, "TELEGRAM_SESSION_EXPIRED", "Telegram sessiyasi eskirgan", error);
    }
    throw logAndCreateAuthError("telegram_validation_started", 400, "INVALID_TELEGRAM_DATA", "Telegram initData formati noto'g'ri", error);
  }
}

async function upsertAuthUser(telegramUser: Parameters<typeof upsertTelegramUser>[0]) {
  try {
    return await upsertTelegramUser(telegramUser);
  } catch (error) {
    throw logAndCreateAuthError("mongodb_user_upsert_started", 503, "AUTH_DATABASE_UNAVAILABLE", "Autentifikatsiya bazasi vaqtincha mavjud emas", error);
  }
}

async function createAuthSession(userId: string) {
  try {
    return await issueSession(userId);
  } catch (error) {
    throw logAndCreateAuthError("session_creation_started", 500, "AUTH_SESSION_CREATION_FAILED", "Sessiya yaratib bo'lmadi", error);
  }
}

function logAuthStage(stage: string) {
  console.info(JSON.stringify({ stage }));
}

function logAndCreateAuthError(
  stage: string,
  statusCode: number,
  code: string,
  message: string,
  cause?: unknown
): HttpError {
  logAuthFailure(stage, code, message, cause);
  return new HttpError(statusCode, code, message);
}

function logAuthFailure(stage: string, code: string, message: string, cause?: unknown) {
  const errorName = cause instanceof Error ? cause.name : "AuthError";
  console.error(JSON.stringify({
    stage,
    errorName,
    message,
    code
  }));
}
