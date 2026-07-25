import { beforeEach, describe, expect, it, vi } from "vitest";
const uploadMock = vi.hoisted(() => vi.fn(async (
  pathname: string,
  _body: File,
  _options: Record<string, unknown>
) => ({
  url: `https://blob.vercel-storage.com/${pathname}`,
  downloadUrl: `https://blob.vercel-storage.com/${pathname}?download=1`,
  pathname,
  contentType: "image/jpeg",
  contentDisposition: "inline",
  etag: "etag"
})));

vi.mock("@vercel/blob/client", async () => ({
  upload: uploadMock,
  handleUpload: vi.fn(async () => ({ type: "blob.generate-client-token", clientToken: "client-token" }))
}));

describe("Vercel Blob direct uploads", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    uploadMock.mockClear();
    vi.stubEnv("MAX_UPLOAD_BYTES", "10485760");
  });

  it("rejects GET /api/uploads instead of treating it as an upload", async () => {
    const { GET } = await import("../../app/api/uploads/route");

    const response = await GET();
    const payload = await response.json();

    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("POST");
    expect(payload.error).toBe("METHOD_NOT_ALLOWED");
  });

  it("generates authenticated client-upload token constraints for supported images", async () => {
    const { buildClientUploadTokenOptions } = await import("../../lib/storage/blob");

    const options = buildClientUploadTokenOptions(
      "reports/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.jpg",
      "image/jpeg"
    );

    expect(options.allowedContentTypes).toEqual(["image/jpeg", "image/png", "image/webp"]);
    expect(options.maximumSizeInBytes).toBeLessThanOrEqual(3.5 * 1024 * 1024);
    expect(options.addRandomSuffix).toBe(true);
    expect(options.tokenPayload).toBe(JSON.stringify({ contentType: "image/jpeg" }));
  });

  it("rejects unsupported MIME types and unsafe paths before token generation", async () => {
    const { buildClientUploadTokenOptions } = await import("../../lib/storage/blob");

    expect(captureUploadError(() => buildClientUploadTokenOptions(
      "reports/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.jpg",
      "image/gif"
    ))).toMatchObject({ statusCode: 400, code: "UPLOAD_TYPE_INVALID" });
    expect(captureUploadError(() => buildClientUploadTokenOptions("../report.jpg", "image/jpeg"))).toMatchObject({
      statusCode: 400,
      code: "UPLOAD_PATH_INVALID"
    });
  });

  it("rejects oversized upload metadata", async () => {
    const { mapBlobUploadResult } = await import("../../lib/storage/blob");

    expect(captureUploadError(() => mapBlobUploadResult({
      url: "https://blob.vercel-storage.com/report.jpg",
      pathname: "reports/user/report.jpg",
      contentType: "image/jpeg",
      size: 4 * 1024 * 1024
    }))).toMatchObject({ statusCode: 413, code: "UPLOAD_TOO_LARGE" });
  });

  it("maps successful Blob responses to report metadata", async () => {
    const { mapBlobUploadResult } = await import("../../lib/storage/blob");

    expect(mapBlobUploadResult({
      url: "https://blob.vercel-storage.com/report.jpg",
      pathname: "reports/user/report.jpg",
      contentType: "image/jpeg",
      size: 120_000
    })).toEqual({
      imageUrl: "https://blob.vercel-storage.com/report.jpg",
      storageKey: "reports/user/report.jpg",
      mimeType: "image/jpeg",
      size: 120_000
    });
  });

  it("maps client upload responses without sending a file to /api/uploads", async () => {
    const { uploadReportImage } = await import("../../features/reporting/image-upload");
    const file = new File([Buffer.from([0xff, 0xd8, 0xff, 0xd9])], "report.jpg", { type: "image/jpeg" });

    const result = await uploadReportImage({ file, token: "session-token" });

    expect(result.imageUrl).toMatch(/^https:\/\/blob\.vercel-storage\.com\/reports\//);
    expect(result.storageKey).toMatch(/^reports\//);
    expect(result.mimeType).toBe("image/jpeg");
    expect(result.size).toBe(file.size);
    expect(uploadMock).toHaveBeenCalledWith(expect.stringMatching(/^reports\/.+\.jpg$/), file, expect.objectContaining({
      access: "public",
      handleUploadUrl: "/api/uploads",
      headers: { authorization: "Bearer session-token" }
    }));
  });

  it("keeps production readiness compatible with Vercel Blob OIDC", async () => {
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

function captureUploadError(action: () => unknown): unknown {
  try {
    action();
    return null;
  } catch (error) {
    return error;
  }
}

describe("browser image preparation", () => {
  it("validates supported MIME types and calculates resized dimensions", async () => {
    const { isSupportedUploadType, scaledDimensions } = await import("../../features/reporting/image-upload");

    expect(isSupportedUploadType("image/jpeg")).toBe(true);
    expect(isSupportedUploadType("image/gif")).toBe(false);
    expect(scaledDimensions(4032, 3024)).toEqual({ width: 1920, height: 1440 });
    expect(scaledDimensions(800, 600)).toEqual({ width: 800, height: 600 });
  });
});
