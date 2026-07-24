import { beforeEach, describe, expect, it, vi } from "vitest";

const putMock = vi.hoisted(() => vi.fn(async (
  pathname: string,
  _body: File,
  _options: Record<string, unknown>
) => ({
  url: `https://blob.vercel-storage.com/${pathname}`,
  pathname
})));

vi.mock("@vercel/blob", () => ({
  put: putMock
}));

describe("Vercel Blob storage", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    putMock.mockClear();
  });

  it("uses Vercel OIDC in production when BLOB_READ_WRITE_TOKEN is not set", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("MAX_UPLOAD_BYTES", "10485760");

    const { uploadImageToStorage } = await import("../../lib/storage/blob");
    const result = await uploadImageToStorage(testImage(), "user_1");

    expect(result.imageUrl).toMatch(/^https:\/\/blob\.vercel-storage\.com\/reports\/user_1\//);
    expect(result.storageKey).toMatch(/^reports\/user_1\//);
    expect(putMock).toHaveBeenCalledOnce();
    expect(putMock.mock.calls[0]?.[2]).toEqual({
      access: "public",
      addRandomSuffix: true
    });
  });

  it("keeps optional legacy token-based Blob authentication", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "legacy-token");
    vi.stubEnv("MAX_UPLOAD_BYTES", "10485760");

    const { uploadImageToStorage } = await import("../../lib/storage/blob");
    await uploadImageToStorage(testImage(), "user_1");

    expect(putMock.mock.calls[0]?.[2]).toEqual({
      access: "public",
      addRandomSuffix: true,
      token: "legacy-token"
    });
  });

  it("keeps the local no-token data URL fallback for browser development", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("MAX_UPLOAD_BYTES", "10485760");

    const { uploadImageToStorage } = await import("../../lib/storage/blob");
    const result = await uploadImageToStorage(testImage(), "user_1");

    expect(result.imageUrl).toMatch(/^data:image\/jpeg;base64,/);
    expect(result.storageKey).toMatch(/^dev-data-url\/reports\/user_1\//);
    expect(putMock).not.toHaveBeenCalled();
  });

  it("does not require BLOB_READ_WRITE_TOKEN for production readiness when Vercel OIDC is used", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("MONGODB_URI", "mongodb+srv://user:password@cluster.mongodb.net/mahalla_fix?retryWrites=true&w=majority");
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "123456:bot-token");
    vi.stubEnv("TELEGRAM_WEBHOOK_SECRET", "webhook-secret");
    vi.stubEnv("TELEGRAM_ADMIN_CHAT_ID", "-100123456");
    vi.stubEnv("TELEGRAM_ADMIN_USER_IDS", "123456");
    vi.stubEnv("SESSION_SECRET", "12345678901234567890123456789012");
    vi.stubEnv("ENABLE_DEV_AUTH_MOCK", "false");
    vi.stubEnv("AI_MOCK_MODE", "false");
    vi.stubEnv("AI_PROVIDER", "qwen");
    vi.stubEnv("AI_API_KEY", "qwen-key");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");

    const { assertProductionReady } = await import("../../lib/env");

    expect(() => assertProductionReady()).not.toThrow();
  });
});

function testImage(): File {
  return new File([Buffer.from([0xff, 0xd8, 0xff, 0xd9])], "report.jpg", { type: "image/jpeg" });
}
