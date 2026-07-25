export const supportedImageMimeTypes = ["image/jpeg", "image/png", "image/webp"] as const;
export const compressedUploadMaxBytes = Math.floor(3.5 * 1024 * 1024);

export type SupportedImageMimeType = typeof supportedImageMimeTypes[number];

export type BlobUploadMetadata = {
  imageUrl: string;
  storageKey: string;
  mimeType: SupportedImageMimeType;
  size: number;
};

