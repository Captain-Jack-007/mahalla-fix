import { NextResponse } from "next/server";
import { z } from "zod";
import { assertProductionReady, env } from "@/lib/env";
import { jsonError, HttpError } from "@/lib/http";
import { issueSession, upsertTelegramUser } from "@/lib/auth/session";
import { validateTelegramInitData } from "@/lib/auth/validate-init-data";

export const runtime = "nodejs";

const bodySchema = z.object({
  initData: z.string().optional(),
  devMock: z.boolean().optional()
});

export async function POST(request: Request) {
  try {
    assertProductionReady();
    const body = bodySchema.parse(await request.json());
    let telegramUser;
    if (body.devMock === true) {
      if (env.NODE_ENV === "production" || !env.ENABLE_DEV_AUTH_MOCK) {
        throw new HttpError(401, "DEV_AUTH_DISABLED", "Development mock auth o'chirilgan");
      }
      telegramUser = {
        telegramUserId: env.DEV_AUTH_TELEGRAM_USER_ID,
        firstName: "Demo",
        lastName: "Citizen",
        username: null,
        languageCode: "uz"
      };
    } else {
      if (!env.TELEGRAM_BOT_TOKEN) throw new HttpError(503, "BOT_NOT_CONFIGURED", "Telegram bot token sozlanmagan");
      if (!body.initData) throw new HttpError(401, "INIT_DATA_REQUIRED", "Telegram initData yuborilmadi");
      telegramUser = validateTelegramInitData({
        initData: body.initData,
        botToken: env.TELEGRAM_BOT_TOKEN,
        maxAgeSeconds: env.TELEGRAM_AUTH_MAX_AGE_SECONDS
      });
    }
    const user = await upsertTelegramUser(telegramUser);
    const token = await issueSession(user.id);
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
