"use client";

import { upload } from "@vercel/blob/client";
import { compressedUploadMaxBytes, supportedImageMimeTypes, type BlobUploadMetadata } from "@/lib/storage/upload-rules";

export type CompressionResult = {
  file: File;
  originalSize: number;
  compressedSize: number;
};

const maxDimension = 1920;
const targetQuality = 0.8;
const extensionByMime = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"]
]);

export function isSupportedUploadType(type: string): boolean {
  return (supportedImageMimeTypes as readonly string[]).includes(type);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export async function compressImageForUpload(file: File): Promise<CompressionResult> {
  if (!isSupportedUploadType(file.type)) throw new Error("UPLOAD_TYPE_INVALID");

  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const { width, height } = scaledDimensions(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const outputType = chooseOutputType(file);
    let blob = await canvasToBlob(canvas, outputType, targetQuality);
    if (blob.size > compressedUploadMaxBytes && outputType !== "image/jpeg") {
      blob = await canvasToBlob(canvas, "image/jpeg", targetQuality);
    }
    if (blob.size > compressedUploadMaxBytes) {
      blob = await canvasToBlob(canvas, "image/jpeg", 0.72);
    }
    if (blob.size > compressedUploadMaxBytes) {
      blob = await canvasToBlob(canvas, "image/jpeg", 0.62);
    }
    if (blob.size > compressedUploadMaxBytes) throw new Error("UPLOAD_TOO_LARGE");

    const type = blob.type || outputType;
    const compressed = new File([blob], uploadFileName(type), { type });
    return {
      file: shouldKeepOriginal(file, compressed) ? file : compressed,
      originalSize: file.size,
      compressedSize: shouldKeepOriginal(file, compressed) ? file.size : compressed.size
    };
  } catch (error) {
    if (error instanceof Error && (error.message === "UPLOAD_TOO_LARGE" || error.message === "UPLOAD_TYPE_INVALID")) throw error;
    throw new Error("IMAGE_COMPRESSION_FAILED");
  }
}

export async function uploadReportImage(input: {
  file: File;
  token: string;
  onProgress?: (percentage: number) => void;
}): Promise<BlobUploadMetadata> {
  const pathname = `reports/${crypto.randomUUID()}/${crypto.randomUUID()}.${extensionForMime(input.file.type)}`;
  const blob = await upload(pathname, input.file, {
    access: "public",
    handleUploadUrl: "/api/uploads",
    contentType: input.file.type,
    clientPayload: JSON.stringify({ contentType: input.file.type, size: input.file.size }),
    headers: { authorization: `Bearer ${input.token}` },
    onUploadProgress: (progress) => input.onProgress?.(progress.percentage)
  });
  return {
    imageUrl: blob.url,
    storageKey: blob.pathname,
    mimeType: assertSupportedResultType(blob.contentType || input.file.type),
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

function shouldKeepOriginal(original: File, compressed: File): boolean {
  return original.size <= compressedUploadMaxBytes && original.size <= compressed.size && original.type === compressed.type;
}

function chooseOutputType(file: File): "image/jpeg" | "image/webp" {
  return file.type === "image/webp" ? "image/webp" : "image/jpeg";
}

function uploadFileName(type: string): string {
  return `${crypto.randomUUID()}.${extensionForMime(type)}`;
}

function extensionForMime(type: string): string {
  const extension = extensionByMime.get(type);
  if (!extension) throw new Error("UPLOAD_TYPE_INVALID");
  return extension;
}

function assertSupportedResultType(type: string) {
  if (!isSupportedUploadType(type)) throw new Error("UPLOAD_TYPE_INVALID");
  return type as BlobUploadMetadata["mimeType"];
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Canvas compression failed"));
    }, type, quality);
  });
}
