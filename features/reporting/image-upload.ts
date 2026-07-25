"use client";

import { upload } from "@vercel/blob/client";
import {
  compressedUploadMaxBytes,
  maxSourceImageBytes,
  sourceImageExtensions,
  sourceImageMimeTypes,
  supportedImageMimeTypes,
  type BlobUploadMetadata,
  type SupportedImageMimeType
} from "@/lib/storage/upload-rules";

export type ImageProcessingStage = "preparing" | "converting" | "optimizing";

export type CompressionResult = {
  file: File;
  originalSize: number;
  compressedSize: number;
  width: number;
  height: number;
  originalFilename: string;
};

type SourceKind = "jpeg" | "png" | "webp" | "heic" | "heif" | "avif" | "gif" | "bmp" | "tiff";
type SourceInfo = {
  mimeType: string;
  kind: SourceKind;
  extension: string | null;
};

const maxDimension = 3072;
const maxDecodedPixels = 42_000_000;
const targetQuality = 0.82;
const extensionByOutputMime = new Map<SupportedImageMimeType, string>([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"]
]);
const extensionMimeMap = new Map<string, SourceInfo>([
  [".jpg", { mimeType: "image/jpeg", kind: "jpeg", extension: ".jpg" }],
  [".jpeg", { mimeType: "image/jpeg", kind: "jpeg", extension: ".jpeg" }],
  [".png", { mimeType: "image/png", kind: "png", extension: ".png" }],
  [".webp", { mimeType: "image/webp", kind: "webp", extension: ".webp" }],
  [".heic", { mimeType: "image/heic", kind: "heic", extension: ".heic" }],
  [".heif", { mimeType: "image/heif", kind: "heif", extension: ".heif" }],
  [".avif", { mimeType: "image/avif", kind: "avif", extension: ".avif" }],
  [".gif", { mimeType: "image/gif", kind: "gif", extension: ".gif" }],
  [".bmp", { mimeType: "image/bmp", kind: "bmp", extension: ".bmp" }],
  [".tif", { mimeType: "image/tiff", kind: "tiff", extension: ".tif" }],
  [".tiff", { mimeType: "image/tiff", kind: "tiff", extension: ".tiff" }]
]);
const sourceMimeKindMap = new Map<string, SourceKind>([
  ["image/jpeg", "jpeg"],
  ["image/jpg", "jpeg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["image/heic", "heic"],
  ["image/heif", "heif"],
  ["image/avif", "avif"],
  ["image/gif", "gif"],
  ["image/bmp", "bmp"],
  ["image/tiff", "tiff"],
  ["image/x-tiff", "tiff"]
]);

export function isSupportedUploadType(type: string, fileName = ""): boolean {
  return validateSourceImage({ type, name: fileName, size: 1 }).ok;
}

export function validateSourceImage(file: Pick<File, "type" | "name" | "size">): { ok: true; info: SourceInfo } | { ok: false; code: string } {
  if (file.size > maxSourceImageBytes) return { ok: false, code: "SOURCE_IMAGE_TOO_LARGE" };
  const info = getSourceInfo(file);
  if (!info) return { ok: false, code: "UPLOAD_TYPE_INVALID" };
  return { ok: true, info };
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export async function compressImageForUpload(
  file: File,
  options: { onStage?: (stage: ImageProcessingStage) => void } = {}
): Promise<CompressionResult> {
  const validation = validateSourceImage(file);
  if (!validation.ok) throw new Error(validation.code);

  try {
    options.onStage?.("preparing");
    const source = await prepareDecodeSource(file, validation.info, options.onStage);
    const bitmap = await createOrientedBitmap(source.blob);
    try {
      assertSafeDecodedSize(bitmap.width, bitmap.height);
      const { width, height } = scaledDimensions(bitmap.width, bitmap.height);
      const canKeepOriginal = canKeepOriginalFile(file, validation.info, source.converted, width, height, bitmap.width, bitmap.height);

      if (canKeepOriginal) {
        return {
          file: file.type === "image/jpg" ? cloneFile(file, "image/jpeg") : file,
          originalSize: file.size,
          compressedSize: file.size,
          width: bitmap.width,
          height: bitmap.height,
          originalFilename: file.name
        };
      }

      options.onStage?.("optimizing");
      const canvas = imageBitmapToCanvas(bitmap, width, height);
      const outputType = chooseOutputType(validation.info);
      const blob = await encodeWithinLimit(canvas, outputType);
      const normalizedType = assertSupportedResultType(blob.type || outputType);
      const normalizedFile = new File([blob], uploadFileName(normalizedType), { type: normalizedType });
      return {
        file: normalizedFile,
        originalSize: file.size,
        compressedSize: normalizedFile.size,
        width,
        height,
        originalFilename: file.name
      };
    } finally {
      bitmap.close();
    }
  } catch (error) {
    if (error instanceof Error && isPublicImageErrorCode(error.message)) throw error;
    throw new Error("IMAGE_PROCESSING_FAILED");
  }
}

export async function uploadReportImage(input: {
  file: File;
  token: string;
  onProgress?: (percentage: number) => void;
}): Promise<BlobUploadMetadata> {
  const contentType = assertSupportedResultType(input.file.type);
  const pathname = `reports/${crypto.randomUUID()}/${crypto.randomUUID()}.${extensionForMime(contentType)}`;
  const blob = await upload(pathname, input.file, {
    access: "public",
    handleUploadUrl: "/api/uploads",
    contentType,
    clientPayload: JSON.stringify({ contentType, size: input.file.size }),
    headers: { authorization: `Bearer ${input.token}` },
    onUploadProgress: (progress) => input.onProgress?.(progress.percentage)
  });
  return {
    imageUrl: blob.url,
    storageKey: blob.pathname,
    mimeType: assertSupportedResultType(blob.contentType || contentType),
    size: input.file.size
  };
}

export function scaledDimensions(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, maxDimension / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale))
  };
}

function getSourceInfo(file: Pick<File, "type" | "name">): SourceInfo | null {
  const normalizedType = file.type.toLowerCase().trim();
  const extension = getExtension(file.name);
  const kind = sourceMimeKindMap.get(normalizedType);
  if (kind && (sourceImageMimeTypes as readonly string[]).includes(normalizedType)) {
    return { mimeType: normalizedType === "image/jpg" ? "image/jpeg" : normalizedType, kind, extension };
  }
  if (extension && (sourceImageExtensions as readonly string[]).includes(extension)) {
    return extensionMimeMap.get(extension) ?? null;
  }
  return null;
}

function getExtension(fileName: string): string | null {
  const match = /\.[a-z0-9]+$/i.exec(fileName.trim());
  return match ? match[0].toLowerCase() : null;
}

async function prepareDecodeSource(
  file: File,
  info: SourceInfo,
  onStage?: (stage: ImageProcessingStage) => void
): Promise<{ blob: Blob; converted: boolean }> {
  if (info.kind === "heic" || info.kind === "heif") {
    onStage?.("converting");
    return { blob: await convertHeic(file), converted: true };
  }
  if (info.kind === "tiff") {
    onStage?.("converting");
    return { blob: await convertTiff(file), converted: true };
  }
  if (info.kind === "gif") {
    // Animated GIFs are intentionally rasterized to the first frame for the MVP report image.
    return { blob: file, converted: true };
  }
  if (info.kind === "bmp" || info.kind === "avif") {
    return { blob: file, converted: true };
  }
  return { blob: file, converted: false };
}

async function convertHeic(file: File): Promise<Blob> {
  try {
    const { default: heic2any } = await import("heic2any");
    const converted = await heic2any({ blob: file, toType: "image/jpeg", quality: targetQuality });
    return Array.isArray(converted) ? converted[0] ?? fail("HEIC_CONVERSION_FAILED") : converted;
  } catch {
    throw new Error("HEIC_CONVERSION_FAILED");
  }
}

async function convertTiff(file: File): Promise<Blob> {
  try {
    const module = await import("utif");
    const UTIF = ("default" in module ? module.default : module) as {
      decode(buffer: ArrayBuffer): Array<Record<string, unknown>>;
      decodeImage(buffer: ArrayBuffer, ifd: Record<string, unknown>): void;
      toRGBA8(ifd: Record<string, unknown>): Uint8Array;
    };
    const buffer = await file.arrayBuffer();
    const ifd = UTIF.decode(buffer)[0];
    if (!ifd) throw new Error("TIFF_CONVERSION_FAILED");
    UTIF.decodeImage(buffer, ifd);
    const width = Number(ifd.width);
    const height = Number(ifd.height);
    assertSafeDecodedSize(width, height);
    const rgba = UTIF.toRGBA8(ifd);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("TIFF_CONVERSION_FAILED");
    context.putImageData(new ImageData(new Uint8ClampedArray(rgba), width, height), 0, 0);
    return await canvasToBlob(canvas, "image/jpeg", targetQuality);
  } catch (error) {
    if (error instanceof Error && error.message === "IMAGE_TOO_MANY_PIXELS") throw error;
    throw new Error("TIFF_CONVERSION_FAILED");
  }
}

async function createOrientedBitmap(blob: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(blob, { imageOrientation: "from-image" });
  } catch {
    try {
      return await createImageBitmap(blob);
    } catch {
      throw new Error("IMAGE_CORRUPT");
    }
  }
}

function assertSafeDecodedSize(width: number, height: number) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0 || width * height > maxDecodedPixels) {
    throw new Error("IMAGE_TOO_MANY_PIXELS");
  }
}

function canKeepOriginalFile(
  file: File,
  info: SourceInfo,
  converted: boolean,
  outputWidth: number,
  outputHeight: number,
  sourceWidth: number,
  sourceHeight: number
): boolean {
  if (converted) return false;
  if (!["jpeg", "png", "webp"].includes(info.kind)) return false;
  if (file.size > compressedUploadMaxBytes) return false;
  if (outputWidth !== sourceWidth || outputHeight !== sourceHeight) return false;
  return true;
}

function cloneFile(file: File, type: SupportedImageMimeType): File {
  return new File([file], uploadFileName(type), { type });
}

function imageBitmapToCanvas(bitmap: ImageBitmap, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { alpha: true });
  if (!context) throw new Error("IMAGE_PROCESSING_FAILED");
  context.drawImage(bitmap, 0, 0, width, height);
  return canvas;
}

function chooseOutputType(info: SourceInfo): SupportedImageMimeType {
  if (info.kind === "png") return "image/png";
  if (info.kind === "webp") return "image/webp";
  return "image/jpeg";
}

async function encodeWithinLimit(canvas: HTMLCanvasElement, preferredType: SupportedImageMimeType): Promise<Blob> {
  const types: SupportedImageMimeType[] = preferredType === "image/png" ? ["image/png", "image/webp", "image/jpeg"] : [preferredType, "image/jpeg"];
  let currentCanvas = canvas;

  for (let resizeAttempt = 0; resizeAttempt < 4; resizeAttempt += 1) {
    for (const type of types) {
      const qualities = type === "image/png" ? [undefined] : [targetQuality, 0.76, 0.68, 0.6];
      for (const quality of qualities) {
        const blob = await canvasToBlob(currentCanvas, type, quality);
        if (blob.size <= compressedUploadMaxBytes) return blob;
      }
    }
    currentCanvas = resizeCanvas(currentCanvas, 0.86);
  }

  throw new Error("UPLOAD_TOO_LARGE");
}

function resizeCanvas(canvas: HTMLCanvasElement, scale: number): HTMLCanvasElement {
  const next = document.createElement("canvas");
  next.width = Math.max(1, Math.round(canvas.width * scale));
  next.height = Math.max(1, Math.round(canvas.height * scale));
  const context = next.getContext("2d", { alpha: true });
  if (!context) throw new Error("IMAGE_PROCESSING_FAILED");
  context.drawImage(canvas, 0, 0, next.width, next.height);
  return next;
}

function uploadFileName(type: SupportedImageMimeType): string {
  return `${crypto.randomUUID()}.${extensionForMime(type)}`;
}

function extensionForMime(type: SupportedImageMimeType): string {
  const extension = extensionByOutputMime.get(type);
  if (!extension) throw new Error("UPLOAD_TYPE_INVALID");
  return extension;
}

function assertSupportedResultType(type: string): SupportedImageMimeType {
  const normalized = type === "image/jpg" ? "image/jpeg" : type;
  if (!(supportedImageMimeTypes as readonly string[]).includes(normalized)) throw new Error("UPLOAD_TYPE_INVALID");
  return normalized as SupportedImageMimeType;
}

function canvasToBlob(canvas: HTMLCanvasElement, type: SupportedImageMimeType, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("IMAGE_PROCESSING_FAILED"));
    }, type, quality);
  });
}

function fail(code: string): never {
  throw new Error(code);
}

function isPublicImageErrorCode(code: string): boolean {
  return [
    "SOURCE_IMAGE_TOO_LARGE",
    "UPLOAD_TYPE_INVALID",
    "UPLOAD_TOO_LARGE",
    "IMAGE_CORRUPT",
    "IMAGE_TOO_MANY_PIXELS",
    "HEIC_CONVERSION_FAILED",
    "TIFF_CONVERSION_FAILED",
    "IMAGE_PROCESSING_FAILED"
  ].includes(code);
}
