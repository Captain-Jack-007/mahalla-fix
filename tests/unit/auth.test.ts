import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { parseAdminUserIds } from "../../lib/env";
import { validateTelegramInitData } from "../../lib/auth/validate-init-data";

describe("Telegram auth", () => {
  it("validates official initData hash and auth_date freshness", () => {
    const botToken = "123456:test-token";
    const now = new Date("2026-07-25T00:00:00.000Z");
    const initData = makeInitData({
      botToken,
      authDate: Math.floor(now.getTime() / 1000),
      user: { id: 123456789, first_name: "Ali", language_code: "uz" }
    });

    const user = validateTelegramInitData({ initData, botToken, maxAgeSeconds: 86400, now });

    expect(user.telegramUserId).toBe("123456789");
    expect(user.firstName).toBe("Ali");
  });

  it("rejects tampered and expired initData", () => {
    const botToken = "123456:test-token";
    const now = new Date("2026-07-25T00:00:00.000Z");
    const initData = makeInitData({
      botToken,
      authDate: Math.floor(now.getTime() / 1000) - 90000,
      user: { id: 123456789, first_name: "Ali" }
    });

    expect(() => validateTelegramInitData({ initData, botToken, maxAgeSeconds: 86400, now })).toThrow(/eskirgan/);
    expect(() => validateTelegramInitData({ initData: initData.replace("Ali", "Vali"), botToken, maxAgeSeconds: 86400, now })).toThrow();
  });

  it("parses admin allowlist deterministically", () => {
    expect(parseAdminUserIds("123, 456,,789")).toEqual(new Set(["123", "456", "789"]));
  });
});

function makeInitData(input: { botToken: string; authDate: number; user: Record<string, unknown> }) {
  const params = new URLSearchParams({
    auth_date: String(input.authDate),
    query_id: "AAHdF6IQAAAAAN0XohDhrOrc",
    user: JSON.stringify(input.user)
  });
  const dataCheckString = Array.from(params.entries())
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");
  const secret = crypto.createHmac("sha256", "WebAppData").update(input.botToken).digest();
  params.set("hash", crypto.createHmac("sha256", secret).update(dataCheckString).digest("hex"));
  return params.toString();
}
