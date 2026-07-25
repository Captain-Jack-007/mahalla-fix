import { describe, expect, it } from "vitest";
import { parseStatusCallback } from "../../lib/telegram/callbacks";
import {
  buildLanguageSelectMessage,
  buildWelcomeMessage,
  parseBotCommand,
  resolveBotLocale
} from "../../lib/telegram/onboarding";
import { languagePreferenceUpdate, savedLanguagePreference } from "../../lib/telegram/preferences";
import { shouldSuppressTelegramUpdate } from "../../lib/telegram/update-dedupe";

describe("Telegram callbacks", () => {
  it("strictly parses valid status callbacks", () => {
    expect(parseStatusCallback("ticket_status:MF-2026-000123:accepted")).toEqual({
      publicTicketId: "MF-2026-000123",
      status: "accepted"
    });
  });

  it("rejects malformed callbacks", () => {
    expect(() => parseStatusCallback("ticket_status:abc:accepted")).toThrow();
    expect(() => parseStatusCallback("ticket_status:MF-2026-000123:done")).toThrow();
  });

  it("parses plain start, bot-username start, and deep-link payloads", () => {
    expect(parseBotCommand("/start", "mahalla_ydeck_bot")).toEqual({ command: "start", payload: null });
    expect(parseBotCommand("/start@mahalla_ydeck_bot", "mahalla_ydeck_bot")).toEqual({ command: "start", payload: null });
    expect(parseBotCommand("/start demo_payload", "mahalla_ydeck_bot")).toEqual({ command: "start", payload: "demo_payload" });
    expect(parseBotCommand("/start@other_bot", "mahalla_ydeck_bot")).toBeNull();
  });

  it("builds the Uzbek welcome message and Web App URLs", () => {
    const message = buildWelcomeMessage({
      locale: "uz",
      firstName: "<Ali>",
      appUrl: "https://mahalla-fix-xi.vercel.app/"
    });

    expect(message.text).toContain("Assalomu alaykum, &lt;Ali&gt;! 👋");
    expect(message.text).toContain("Mahalla Fix orqali hududingizdagi kommunal va infratuzilma muammolari");
    expect(message.reply_markup.inline_keyboard[0]?.[0]).toEqual({
      text: "Muammo haqida xabar berish",
      web_app: { url: "https://mahalla-fix-xi.vercel.app/report" }
    });
    expect(message.reply_markup.inline_keyboard[1]?.[0]).toEqual({
      text: "Mening murojaatlarim",
      web_app: { url: "https://mahalla-fix-xi.vercel.app/reports" }
    });
    expect(message.reply_markup.inline_keyboard[2]?.[0]?.callback_data).toBe("language:select");
  });

  it("builds the Russian welcome message", () => {
    const message = buildWelcomeMessage({
      locale: "ru",
      firstName: "Анна",
      appUrl: "https://mahalla-fix-xi.vercel.app"
    });

    expect(message.text).toContain("Здравствуйте, Анна! 👋");
    expect(message.text).toContain("С помощью Mahalla Fix");
    expect(message.reply_markup.inline_keyboard[0]?.[0]).toEqual({
      text: "Сообщить о проблеме",
      web_app: { url: "https://mahalla-fix-xi.vercel.app/report" }
    });
    expect(message.reply_markup.inline_keyboard[1]?.[0]?.text).toBe("Мои обращения");
    expect(message.reply_markup.inline_keyboard[2]?.[0]).toEqual({
      text: "Сменить язык",
      callback_data: "language:select"
    });
  });

  it("prefers saved language before Telegram language and falls back to Uzbek", () => {
    expect(resolveBotLocale({ savedPreference: "uz", telegramLanguageCode: "ru" })).toBe("uz");
    expect(resolveBotLocale({ savedPreference: null, telegramLanguageCode: "ru-RU" })).toBe("ru");
    expect(resolveBotLocale({ savedPreference: null, telegramLanguageCode: "en" })).toBe("uz");
  });

  it("builds language-selection callbacks", () => {
    expect(buildLanguageSelectMessage("uz").reply_markup.inline_keyboard[0]).toEqual([
      { text: "O'zbekcha", callback_data: "language:uz" },
      { text: "Русский", callback_data: "language:ru" }
    ]);
  });

  it("builds a MongoDB update that persists language callback selection", () => {
    const now = new Date("2026-07-25T00:00:00.000Z");
    const update = languagePreferenceUpdate({
      telegramUserId: "123",
      firstName: "Ali",
      lastName: null,
      username: null,
      languageCode: "uz"
    }, "ru", now);

    expect(update.$set.languagePreference).toBe("ru");
    expect(update.$set.languageCode).toBe("uz");
    expect(update.$setOnInsert.telegramUserId).toBe("123");
    expect(savedLanguagePreference({ languagePreference: "ru", languageCode: "uz" })).toBe("ru");
  });

  it("suppresses duplicate Telegram updates after an update_id was stored", () => {
    expect(shouldSuppressTelegramUpdate(null)).toBe(false);
    expect(shouldSuppressTelegramUpdate({ updateId: 1001, processedAt: new Date("2026-07-25T00:00:00.000Z") })).toBe(true);
  });
});
