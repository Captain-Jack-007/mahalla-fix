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
    expect(options.maximumSizeInBytes).toBe(10 * 1024 * 1024);
    expect(options.addRandomSuffix).toBe(true);
    expect(options.tokenPayload).toBe(JSON.stringify({ contentType: "image/jpeg" }));
  });

  it("rejects unsupported MIME types and unsafe paths before token generation", async () => {
    const { buildClientUploadTokenOptions } = await import("../../lib/storage/blob");

    expect(captureUploadError(() => buildClientUploadTokenOptions(
      "reports/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.jpg",
      "image/heic"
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
      size: 11 * 1024 * 1024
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
      headers: { authorization: "Bearer session-token" },
      clientPayload: JSON.stringify({ contentType: "image/jpeg", size: file.size })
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
  it("validates practical source formats by MIME type and extension", async () => {
    const { isSupportedUploadType, validateSourceImage } = await import("../../features/reporting/image-upload");
    const supported = [
      ["image/jpeg", "photo.jpg"],
      ["image/jpg", "photo.jpg"],
      ["image/png", "screenshot.png"],
      ["image/webp", "chat.webp"],
      ["image/heic", "iphone.heic"],
      ["image/heif", "iphone.heif"],
      ["image/avif", "export.avif"],
      ["image/gif", "clip.gif"],
      ["image/bmp", "scan.bmp"],
      ["image/tiff", "scan.tif"],
      ["image/x-tiff", "scan.tiff"],
      ["", "fallback.heic"]
    ] as const;

    for (const [type, name] of supported) {
      expect(isSupportedUploadType(type, name), `${type} ${name}`).toBe(true);
      expect(validateSourceImage({ type, name, size: 10 * 1024 * 1024 }).ok).toBe(true);
    }

    expect(isSupportedUploadType("image/svg+xml", "unsafe.svg")).toBe(false);
    expect(validateSourceImage({ type: "application/pdf", name: "file.pdf", size: 1000 })).toEqual({ ok: false, code: "UPLOAD_TYPE_INVALID" });
  });

  it("accepts source images up to 20 MB and rejects larger files", async () => {
    const { validateSourceImage } = await import("../../features/reporting/image-upload");

    expect(validateSourceImage({ type: "image/jpeg", name: "exact-10mb.jpg", size: 10 * 1024 * 1024 }).ok).toBe(true);
    expect(validateSourceImage({ type: "image/jpeg", name: "under-20mb.jpg", size: 20 * 1024 * 1024 }).ok).toBe(true);
    expect(validateSourceImage({ type: "image/jpeg", name: "over-20mb.jpg", size: 20 * 1024 * 1024 + 1 })).toEqual({ ok: false, code: "SOURCE_IMAGE_TOO_LARGE" });
  });

  it("calculates no-crop resized dimensions with a larger AI-safe maximum", async () => {
    const { scaledDimensions } = await import("../../features/reporting/image-upload");

    expect(scaledDimensions(4032, 3024)).toEqual({ width: 3072, height: 2304 });
    expect(scaledDimensions(800, 600)).toEqual({ width: 800, height: 600 });
    expect(scaledDimensions(1200, 3000)).toEqual({ width: 1200, height: 3000 });
  });

  it("reports corrupt images without falling back to a fake upload", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn().mockRejectedValue(new Error("decode failed")));
    const { compressImageForUpload } = await import("../../features/reporting/image-upload");
    const file = new File([Buffer.from("not an image")], "broken.jpg", { type: "image/jpeg" });

    await expect(compressImageForUpload(file)).rejects.toThrow("IMAGE_CORRUPT");
  });
});

describe("upload visual regression guards", () => {
  it("keeps Mahalla Fix primary green independent from Telegram blue theme buttons", async () => {
    const { readFile } = await import("node:fs/promises");
    const css = await readFile("app/globals.css", "utf8");

    expect(css).toContain("--brand-primary: #0b7a46");
    expect(css).toContain("--primary: var(--brand-primary)");
    expect(css).not.toMatch(/--primary:\s*var\(--tg-theme-button-color/);
  });

  it("shows selected upload images completely instead of cropping previews", async () => {
    const { readFile } = await import("node:fs/promises");
    const css = await readFile("app/globals.css", "utf8");

    expect(css).toMatch(/\.image-preview-frame img\s*\{[^}]*object-fit:\s*contain/s);
    expect(css).not.toMatch(/\.preview-block img[^}]*object-fit:\s*cover/s);
  });

  it("exposes a broad but safe file picker accept list", async () => {
    const { uploadAcceptAttribute } = await import("../../lib/storage/upload-rules");

    expect(uploadAcceptAttribute).toContain("image/heic");
    expect(uploadAcceptAttribute).toContain(".tiff");
    expect(uploadAcceptAttribute).not.toContain("image/svg+xml");
  });
});
