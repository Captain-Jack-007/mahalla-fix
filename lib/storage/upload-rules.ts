export const sourceImageMimeTypes = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "image/avif",
  "image/gif",
  "image/bmp",
  "image/tiff",
  "image/x-tiff"
] as const;

export const supportedImageMimeTypes = ["image/jpeg", "image/png", "image/webp"] as const;
export const sourceImageExtensions = [".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif", ".avif", ".gif", ".bmp", ".tif", ".tiff"] as const;
export const uploadAcceptAttribute = [...sourceImageMimeTypes, ...sourceImageExtensions].join(",");
export const maxSourceImageBytes = 20 * 1024 * 1024;
export const compressedUploadMaxBytes = 10 * 1024 * 1024;

export type SupportedImageMimeType = typeof supportedImageMimeTypes[number];
export type SourceImageMimeType = typeof sourceImageMimeTypes[number];

export type BlobUploadMetadata = {
  imageUrl: string;
  storageKey: string;
  mimeType: SupportedImageMimeType;
  size: number;
};
