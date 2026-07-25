import { describe, expect, it } from "vitest";
import {
  isApprovalReplyText,
  normalizeApprovalReplyText,
  parseStatusCallback,
  parseTicketActionCallback,
  statusForTicketAction
} from "../../lib/telegram/callbacks";
import { formatApprovedChannelPost, isSafePublicPhotoUrl, statusButtons } from "../../lib/telegram/notifications";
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

  it("parses compact ticket action callbacks", () => {
    expect(parseTicketActionCallback("ticket:approve:MF-2026-000123")).toEqual({
      action: "approve",
      publicTicketId: "MF-2026-000123"
    });
    expect(statusForTicketAction("reject")).toBe("rejected");
    expect(statusForTicketAction("progress")).toBe("in_progress");
    expect(statusForTicketAction("resolve")).toBe("resolved");
    expect(() => parseTicketActionCallback("ticket:approve:unsafe-id")).toThrow();
  });

  it("normalizes only exact approval reply phrases", () => {
    expect(normalizeApprovalReplyText("  QABUL   QILINDI  ")).toBe("qabul qilindi");
    expect(isApprovalReplyText("Qabul qilindi")).toBe(true);
    expect(isApprovalReplyText("qabul qilindi")).toBe(true);
    expect(isApprovalReplyText("QABUL QILINDI")).toBe(true);
    expect(isApprovalReplyText("Принято")).toBe(true);
    expect(isApprovalReplyText(" принято ")).toBe(true);
    expect(isApprovalReplyText("qabul")).toBe(false);
    expect(isApprovalReplyText("qilindi shekilli")).toBe(false);
    expect(isApprovalReplyText("qabul qilinmasin")).toBe(false);
  });

  it("builds approval and post-approval operator keyboards", () => {
    expect(statusButtons("MF-2026-000123", "submitted")).toEqual([
      [{ text: "✅ Qabul qilindi", callback_data: "ticket:approve:MF-2026-000123" }],
      [{ text: "✏️ Tahrirlash", callback_data: "ticket:edit:MF-2026-000123" }],
      [{ text: "❌ Rad etildi", callback_data: "ticket:reject:MF-2026-000123" }]
    ]);
    expect(statusButtons("MF-2026-000123", "accepted")).toEqual([
      [{ text: "👷 Mas'ulga biriktirish", callback_data: "ticket:progress:MF-2026-000123" }],
      [{ text: "🚧 Jarayonda", callback_data: "ticket:progress:MF-2026-000123" }],
      [{ text: "✅ Hal qilindi", callback_data: "ticket:resolve:MF-2026-000123" }]
    ]);
    expect(statusButtons("MF-2026-000123", "accepted", true)[0]?.[0]?.callback_data).toBe("ticket:retry_publish:MF-2026-000123");
  });

  it("formats a sanitized approved-channel post without citizen identifiers", () => {
    const post = formatApprovedChannelPost({
      publicTicketId: "MF-2026-000124",
      imageUrl: "https://blob.vercel-storage.com/report.jpg",
      category: "road_pothole",
      severity: "high",
      description: "Yo'l qoplamasi buzilgan va transport harakatiga xavf tug'dirmoqda.",
      aiConfidence: 0.9,
      address: "Yashnobod tumani",
      latitude: 41.3,
      longitude: 69.2,
      createdAt: new Date("2026-07-25T00:00:00.000Z")
    }, "accepted");

    expect(post).toContain("✅ <b>QABUL QILINGAN MUROJAAT</b>");
    expect(post).toContain("🎫 <b>Murojaat:</b> MF-2026-000124");
    expect(post).toContain("📌 <b>Holat:</b> Qabul qilindi");
    expect(post).toContain("🗺 <b>Xarita:</b> https://www.google.com/maps?q=41.3,69.2");
    expect(post).not.toMatch(/telegramUserId|username|ObjectId|storageKey|admin/i);
  });

  it("accepts only safe public raster image URLs for Telegram photo publication", () => {
    expect(isSafePublicPhotoUrl("https://blob.vercel-storage.com/report.jpg")).toBe(true);
    expect(isSafePublicPhotoUrl("https://blob.vercel-storage.com/report.webp?download=1")).toBe(true);
    expect(isSafePublicPhotoUrl("http://blob.vercel-storage.com/report.jpg")).toBe(false);
    expect(isSafePublicPhotoUrl("https://user:pass@blob.vercel-storage.com/report.jpg")).toBe(false);
    expect(isSafePublicPhotoUrl("https://blob.vercel-storage.com/report.svg")).toBe(false);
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
