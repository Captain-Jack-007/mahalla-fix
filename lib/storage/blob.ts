import { put } from "@vercel/blob";
import { env } from "@/lib/env";
import { HttpError } from "@/lib/http";

const supportedMimeTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const extensionByMime = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"]
]);

export async function uploadImageToStorage(file: File, userId: string) {
  if (!supportedMimeTypes.has(file.type)) {
    throw new HttpError(400, "UPLOAD_TYPE_INVALID", "Faqat JPEG, PNG yoki WebP rasm yuboring");
  }
  if (file.size > env.MAX_UPLOAD_BYTES) {
    throw new HttpError(413, "UPLOAD_TOO_LARGE", "Rasm hajmi 10 MB dan oshmasligi kerak");
  }

  const ext = extensionByMime.get(file.type);
  if (!ext) throw new HttpError(400, "UPLOAD_TYPE_INVALID", "Rasm fayl turi noto'g'ri");
  const pathname = `reports/${userId}/${crypto.randomUUID()}.${ext}`;

  if (!env.BLOB_READ_WRITE_TOKEN) {
    if (env.NODE_ENV !== "production") {
      const buffer = Buffer.from(await file.arrayBuffer());
      return {
        imageUrl: `data:${file.type};base64,${buffer.toString("base64")}`,
        storageKey: `dev-data-url/${pathname}`,
        mimeType: file.type,
        size: file.size
      };
    }
  }

  const blob = await put(pathname, file, {
    access: "public",
    addRandomSuffix: true,
    ...(env.BLOB_READ_WRITE_TOKEN ? { token: env.BLOB_READ_WRITE_TOKEN } : {})
  });

  return {
    imageUrl: blob.url,
    storageKey: blob.pathname,
    mimeType: file.type,
    size: file.size
  };
}
