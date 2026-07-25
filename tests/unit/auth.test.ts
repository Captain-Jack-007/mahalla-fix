import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { parseAdminUserIds, parseEnvBoolean } from "../../lib/env";
import { TelegramInitDataError, validateTelegramInitData } from "../../lib/auth/validate-init-data";
import { mongoUriHasDatabaseName, resolveMongoDatabaseName } from "../../lib/mongo-config";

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

  it("classifies malformed Telegram initData separately from signature failures", () => {
    const botToken = "123456:test-token";
    const now = new Date("2026-07-25T00:00:00.000Z");
    const malformed = captureTelegramError(() => validateTelegramInitData({
      initData: "invalid-test-data",
      botToken,
      maxAgeSeconds: 86400,
      now
    }));
    const invalidSignature = captureTelegramError(() => validateTelegramInitData({
      initData: new URLSearchParams({
        auth_date: String(Math.floor(now.getTime() / 1000)),
        user: JSON.stringify({ id: 123456789, first_name: "Ali" }),
        hash: "0".repeat(64)
      }).toString(),
      botToken,
      maxAgeSeconds: 86400,
      now
    }));

    expect(malformed?.reason).toBe("malformed");
    expect(invalidSignature?.reason).toBe("signature_invalid");
  });

  it("classifies expired Telegram initData with a valid signature", () => {
    const botToken = "123456:test-token";
    const now = new Date("2026-07-25T00:00:00.000Z");
    const initData = makeInitData({
      botToken,
      authDate: Math.floor(now.getTime() / 1000) - 90000,
      user: { id: 123456789, first_name: "Ali" }
    });

    const error = captureTelegramError(() => validateTelegramInitData({
      initData,
      botToken,
      maxAgeSeconds: 86400,
      now
    }));

    expect(error?.reason).toBe("expired");
  });

  it("parses admin allowlist deterministically", () => {
    expect(parseAdminUserIds("123, 456,,789")).toEqual(new Set(["123", "456", "789"]));
  });

  it("parses boolean environment strings without treating false as truthy", () => {
    expect(parseEnvBoolean("true")).toBe(true);
    expect(parseEnvBoolean("false")).toBe(false);
    expect(parseEnvBoolean(true)).toBe(true);
    expect(parseEnvBoolean(undefined)).toBeUndefined();
  });

  it("derives MongoDB database name from shared Atlas URI path", () => {
    const uri = "mongodb+srv://user:password@cluster.mongodb.net/shared_database?retryWrites=true&w=majority";

    expect(resolveMongoDatabaseName({ uri, nodeEnv: "production" })).toBe("shared_database");
    expect(mongoUriHasDatabaseName(uri)).toBe(true);
  });

  it("lets MONGODB_DB override the URI database and fails closed in production without either", () => {
    const uri = "mongodb+srv://user:password@cluster.mongodb.net/shared_database?retryWrites=true&w=majority";

    expect(resolveMongoDatabaseName({ uri, override: "override_db", nodeEnv: "production" })).toBe("override_db");
    expect(() => resolveMongoDatabaseName({
      uri: "mongodb+srv://user:password@cluster.mongodb.net/?retryWrites=true&w=majority",
      nodeEnv: "production"
    })).toThrow(/database name/i);
  });
});

function captureTelegramError(action: () => unknown): TelegramInitDataError | null {
  try {
    action();
    return null;
  } catch (error) {
    if (error instanceof TelegramInitDataError) return error;
    throw error;
  }
}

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
