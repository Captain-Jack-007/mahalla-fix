import { z } from "zod";
import { env } from "@/lib/env";
import { HttpError } from "@/lib/http";
import {
  compressedUploadMaxBytes,
  supportedImageMimeTypes,
  type BlobUploadMetadata,
  type SupportedImageMimeType
} from "./upload-rules";

const supportedMimeSet = new Set<string>(supportedImageMimeTypes);
const uploadPathSchema = z.string().regex(/^reports\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/i);

export function assertSupportedImageMimeType(contentType: string): asserts contentType is SupportedImageMimeType {
  if (!supportedMimeSet.has(contentType)) {
    throw new HttpError(400, "UPLOAD_TYPE_INVALID", "Upload uchun rasm JPG, PNG yoki WebP formatiga moslashtirilishi kerak");
  }
}

export function assertSafeUploadPath(pathname: string) {
  if (!uploadPathSchema.safeParse(pathname).success) {
    throw new HttpError(400, "UPLOAD_PATH_INVALID", "Upload manzili noto'g'ri");
  }
}

export function buildClientUploadTokenOptions(pathname: string, contentType: string) {
  assertSafeUploadPath(pathname);
  assertSupportedImageMimeType(contentType);
  return {
    allowedContentTypes: [...supportedImageMimeTypes],
    maximumSizeInBytes: Math.min(env.MAX_UPLOAD_BYTES, compressedUploadMaxBytes),
    validUntil: Date.now() + 5 * 60 * 1000,
    addRandomSuffix: true,
    tokenPayload: JSON.stringify({ contentType })
  };
}

export function mapBlobUploadResult(input: {
  url: string;
  pathname: string;
  contentType: string;
  size: number;
}): BlobUploadMetadata {
  assertSupportedImageMimeType(input.contentType);
  if (input.size > Math.min(env.MAX_UPLOAD_BYTES, compressedUploadMaxBytes)) {
    throw new HttpError(413, "UPLOAD_TOO_LARGE", "Rasm hajmi belgilangan limitdan oshdi");
  }
  return {
    imageUrl: input.url,
    storageKey: input.pathname,
    mimeType: input.contentType,
    size: input.size
  };
}

export function parseClientUploadPayload(payload: string | null): { contentType: SupportedImageMimeType; size?: number | undefined } {
  try {
    const parsed = z.object({
      contentType: z.enum(supportedImageMimeTypes),
      size: z.number().int().positive().max(Math.min(env.MAX_UPLOAD_BYTES, compressedUploadMaxBytes)).optional()
    }).parse(payload ? JSON.parse(payload) : {});
    return parsed;
  } catch {
    throw new HttpError(400, "UPLOAD_CLIENT_PAYLOAD_INVALID", "Upload ma'lumoti noto'g'ri");
  }
}
