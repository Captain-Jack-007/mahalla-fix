import type { IncidentAnalysis } from "@/lib/ai/schemas";
import type { TicketCategory, TicketSeverity } from "@/lib/tickets/categories";

export const reportDraftStorageKey = "mahalla.draft";

export type ReportDraft = {
  imageUrl: string | null;
  storageKey: string | null;
  localPreviewUrl: string | null;
  imageMimeType: string | null;
  imageSize: number | null;
  originalImageSize: number | null;
  originalFilename: string | null;
  imageWidth: number | null;
  imageHeight: number | null;
  location: { lat: number; lng: number } | null;
  address: string | null;
  analysis: IncidentAnalysis | null;
  category: TicketCategory;
  severity: TicketSeverity;
  description: string;
  idempotencyKey: string;
  lowConfidenceConfirmed: boolean;
};

export type DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type CompletedUploadPatch = {
  imageUrl: string;
  storageKey: string;
  localPreviewUrl: string;
  imageMimeType: string;
  imageSize: number;
  originalImageSize: number;
  originalFilename: string;
  imageWidth: number;
  imageHeight: number;
};

export function createEmptyReportDraft(createId: () => string = () => crypto.randomUUID()): ReportDraft {
  return {
    imageUrl: null,
    storageKey: null,
    localPreviewUrl: null,
    imageMimeType: null,
    imageSize: null,
    originalImageSize: null,
    originalFilename: null,
    imageWidth: null,
    imageHeight: null,
    location: null,
    address: null,
    analysis: null,
    category: "other",
    severity: "medium",
    description: "",
    idempotencyKey: createId(),
    lowConfidenceConfirmed: false
  };
}

export function createPersistedReportDraft(draft: ReportDraft): ReportDraft {
  return sanitizeStoredReportDraft({ ...draft, localPreviewUrl: null });
}

export function sanitizeStoredReportDraft(draft: ReportDraft): ReportDraft {
  if (!draft.imageUrl?.startsWith("data:")) return draft;
  return { ...draft, imageUrl: null, storageKey: null, localPreviewUrl: null };
}

export function isEmptyReportDraft(draft: ReportDraft): boolean {
  return !draft.imageUrl
    && !draft.storageKey
    && !draft.localPreviewUrl
    && !draft.imageMimeType
    && draft.imageSize === null
    && draft.originalImageSize === null
    && !draft.originalFilename
    && draft.imageWidth === null
    && draft.imageHeight === null
    && !draft.location
    && !draft.address
    && !draft.analysis
    && draft.category === "other"
    && draft.severity === "medium"
    && draft.description === ""
    && draft.lowConfidenceConfirmed === false;
}

export function readPersistedReportDraft(
  storage: DraftStorage | null,
  createId: () => string = () => crypto.randomUUID()
): ReportDraft {
  const empty = createEmptyReportDraft(createId);
  if (!storage) return empty;

  try {
    const stored = storage.getItem(reportDraftStorageKey);
    return stored ? sanitizeStoredReportDraft({ ...empty, ...JSON.parse(stored), localPreviewUrl: null }) : empty;
  } catch {
    return empty;
  }
}

export function shouldResetDraftForInitialReportView(input: {
  initialView: string;
  navigationType: string | null;
}): boolean {
  return input.initialView === "upload" && input.navigationType === "navigate";
}

export function persistReportDraft(draft: ReportDraft, storage: DraftStorage | null) {
  if (!storage) return;

  if (isEmptyReportDraft(draft)) {
    storage.removeItem(reportDraftStorageKey);
    return;
  }

  storage.setItem(reportDraftStorageKey, JSON.stringify(createPersistedReportDraft(draft)));
}

export function resetReportDraft(input: {
  current: ReportDraft;
  revokeObjectUrl?: (url: string) => void;
  localStorage?: DraftStorage | null;
  sessionStorage?: DraftStorage | null;
  createId?: () => string;
}): ReportDraft {
  revokeLocalObjectUrl(input.current.localPreviewUrl, input.revokeObjectUrl);
  input.localStorage?.removeItem(reportDraftStorageKey);
  input.sessionStorage?.removeItem(reportDraftStorageKey);
  return createEmptyReportDraft(input.createId);
}

export function applyCompletedUploadToDraft(input: {
  current: ReportDraft;
  uploadGeneration: number;
  currentGeneration: number;
  patch: CompletedUploadPatch;
}): ReportDraft {
  if (input.uploadGeneration !== input.currentGeneration) return input.current;
  return {
    ...input.current,
    imageUrl: input.patch.imageUrl,
    storageKey: input.patch.storageKey,
    localPreviewUrl: input.patch.localPreviewUrl,
    imageMimeType: input.patch.imageMimeType,
    imageSize: input.patch.imageSize,
    originalImageSize: input.patch.originalImageSize,
    originalFilename: input.patch.originalFilename,
    imageWidth: input.patch.imageWidth,
    imageHeight: input.patch.imageHeight,
    analysis: null,
    description: "",
    lowConfidenceConfirmed: false
  };
}

export function revokeLocalObjectUrl(url: string | null, revokeObjectUrl: ((url: string) => void) | undefined = defaultRevokeObjectUrl) {
  if (url?.startsWith("blob:")) revokeObjectUrl?.(url);
}

function defaultRevokeObjectUrl(url: string) {
  URL.revokeObjectURL(url);
}
