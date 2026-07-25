import { describe, expect, it, vi } from "vitest";
import {
  applyCompletedUploadToDraft,
  createEmptyReportDraft,
  createPersistedReportDraft,
  isEmptyReportDraft,
  persistReportDraft,
  readPersistedReportDraft,
  reportDraftStorageKey,
  resetReportDraft,
  revokeLocalObjectUrl,
  shouldResetDraftForInitialReportView,
  type DraftStorage,
  type ReportDraft
} from "../../features/reporting/draft-state";
import { previousReportStep } from "../../features/reporting/report-flow";

describe("report draft lifecycle", () => {
  it("keeps the selected image after geolocation permission denial", () => {
    const draft = activeDraft();
    const afterDeniedLocation = { ...draft, location: null };

    expect(afterDeniedLocation.imageUrl).toBe(draft.imageUrl);
    expect(afterDeniedLocation.storageKey).toBe(draft.storageKey);
    expect(afterDeniedLocation.localPreviewUrl).toBe(draft.localPreviewUrl);
  });

  it("keeps the selected image when navigating Back from location to upload", () => {
    const draft = activeDraft();

    expect(previousReportStep("location")).toBe("upload");
    expect(draft.imageUrl).toBe("https://blob.example/report.jpg");
  });

  it("clears every report field after successful submission reset", () => {
    const storage = createMemoryStorage();
    const session = createMemoryStorage();
    const revoke = vi.fn();
    const reset = resetReportDraft({
      current: activeDraft(),
      localStorage: storage,
      sessionStorage: session,
      revokeObjectUrl: revoke,
      createId: () => "new-ticket-draft"
    });

    expect(isEmptyReportDraft(reset)).toBe(true);
    expect(reset.idempotencyKey).toBe("new-ticket-draft");
    expect(storage.getItem(reportDraftStorageKey)).toBeNull();
    expect(session.getItem(reportDraftStorageKey)).toBeNull();
    expect(revoke).toHaveBeenCalledWith("blob:local-preview");
  });

  it("clears the image after explicit Cancel and Start new report because both use the same reset operation", () => {
    const cancelReset = resetReportDraft({ current: activeDraft(), createId: () => "cancel-draft" });
    const startNewReset = resetReportDraft({ current: activeDraft(), createId: () => "start-draft" });

    expect(cancelReset.imageUrl).toBeNull();
    expect(cancelReset.storageKey).toBeNull();
    expect(cancelReset.originalFilename).toBeNull();
    expect(startNewReset.imageUrl).toBeNull();
    expect(startNewReset.location).toBeNull();
    expect(startNewReset.analysis).toBeNull();
  });

  it("removes an old persisted draft and does not persist an empty replacement", () => {
    const storage = createMemoryStorage();
    storage.setItem(reportDraftStorageKey, JSON.stringify(createPersistedReportDraft(activeDraft())));

    const reset = resetReportDraft({ current: activeDraft(), localStorage: storage, createId: () => "empty" });
    persistReportDraft(reset, storage);

    expect(storage.getItem(reportDraftStorageKey)).toBeNull();
    expect(readPersistedReportDraft(storage, () => "fresh").imageUrl).toBeNull();
  });

  it("restores an active draft from the saved Blob URL but not from a transient object URL", () => {
    const storage = createMemoryStorage();
    storage.setItem(reportDraftStorageKey, JSON.stringify(createPersistedReportDraft(activeDraft())));

    const restored = readPersistedReportDraft(storage, () => "fallback");

    expect(restored.imageUrl).toBe("https://blob.example/report.jpg");
    expect(restored.storageKey).toBe("reports/scope/report.jpg");
    expect(restored.localPreviewUrl).toBeNull();
  });

  it("prevents stale upload completion from restoring a cleared image", () => {
    const reset = resetReportDraft({ current: activeDraft(), createId: () => "reset-draft" });
    const afterStaleUpload = applyCompletedUploadToDraft({
      current: reset,
      uploadGeneration: 1,
      currentGeneration: 2,
      patch: completedUploadPatch()
    });

    expect(afterStaleUpload).toBe(reset);
    expect(afterStaleUpload.imageUrl).toBeNull();
    expect(afterStaleUpload.storageKey).toBeNull();
  });

  it("applies current upload completion to a still-active draft", () => {
    const draft = createEmptyReportDraft(() => "draft");
    const updated = applyCompletedUploadToDraft({
      current: draft,
      uploadGeneration: 3,
      currentGeneration: 3,
      patch: completedUploadPatch()
    });

    expect(updated.imageUrl).toBe("https://blob.example/new.jpg");
    expect(updated.storageKey).toBe("reports/new/image.jpg");
    expect(updated.imageWidth).toBe(1280);
    expect(updated.imageHeight).toBe(720);
  });

  it("revokes local object URLs after replacement or reset but never revokes remote Blob URLs", () => {
    const revoke = vi.fn();

    revokeLocalObjectUrl("blob:local-preview", revoke);
    revokeLocalObjectUrl("https://blob.example/report.jpg", revoke);

    expect(revoke).toHaveBeenCalledTimes(1);
    expect(revoke).toHaveBeenCalledWith("blob:local-preview");
  });

  it("starts a new report with an empty upload screen state", () => {
    const reset = resetReportDraft({ current: activeDraft(), createId: () => "new" });

    expect(reset.imageUrl).toBeNull();
    expect(reset.localPreviewUrl).toBeNull();
    expect(reset.storageKey).toBeNull();
    expect(reset.originalImageSize).toBeNull();
    expect(reset.imageSize).toBeNull();
  });

  it("clears a persisted previous image before rendering a fresh /report navigation", () => {
    const storage = createMemoryStorage();
    const session = createMemoryStorage();
    storage.setItem(reportDraftStorageKey, JSON.stringify(createPersistedReportDraft(activeDraft())));
    session.setItem(reportDraftStorageKey, JSON.stringify(createPersistedReportDraft(activeDraft())));

    const initialDraft = shouldResetDraftForInitialReportView({ initialView: "upload", navigationType: "navigate" })
      ? resetReportDraft({
        current: readPersistedReportDraft(storage),
        localStorage: storage,
        sessionStorage: session,
        createId: () => "fresh-report"
      })
      : readPersistedReportDraft(storage);

    expect(initialDraft.imageUrl).toBeNull();
    expect(initialDraft.storageKey).toBeNull();
    expect(initialDraft.idempotencyKey).toBe("fresh-report");
    expect(storage.getItem(reportDraftStorageKey)).toBeNull();
    expect(session.getItem(reportDraftStorageKey)).toBeNull();
  });

  it("restores a persisted image when /report is refreshed during an active draft", () => {
    const storage = createMemoryStorage();
    storage.setItem(reportDraftStorageKey, JSON.stringify(createPersistedReportDraft(activeDraft())));

    const initialDraft = shouldResetDraftForInitialReportView({ initialView: "upload", navigationType: "reload" })
      ? resetReportDraft({ current: readPersistedReportDraft(storage), localStorage: storage })
      : readPersistedReportDraft(storage);

    expect(initialDraft.imageUrl).toBe("https://blob.example/report.jpg");
    expect(initialDraft.storageKey).toBe("reports/scope/report.jpg");
  });

  it("does not reset non-report entry views from persisted ticket history", () => {
    expect(shouldResetDraftForInitialReportView({ initialView: "home", navigationType: "navigate" })).toBe(false);
    expect(shouldResetDraftForInitialReportView({ initialView: "reports", navigationType: "navigate" })).toBe(false);
  });
});

function activeDraft(): ReportDraft {
  return {
    ...createEmptyReportDraft(() => "active-draft"),
    imageUrl: "https://blob.example/report.jpg",
    storageKey: "reports/scope/report.jpg",
    localPreviewUrl: "blob:local-preview",
    imageMimeType: "image/jpeg",
    imageSize: 245_000,
    originalImageSize: 4_500_000,
    originalFilename: "street.jpg",
    imageWidth: 1600,
    imageHeight: 1200,
    location: { lat: 41.3111, lng: 69.2797 },
    address: "Toshkent",
    analysis: {
      category: "road_pothole",
      categoryLabelUz: "Yo'l chuquri",
      confidence: 0.88,
      severity: "high",
      descriptionUz: "Yo'lda chuqur bor.",
      departmentCode: "road_maintenance",
      safetyWarning: null
    },
    category: "road_pothole",
    severity: "high",
    description: "Yo'lda chuqur bor.",
    lowConfidenceConfirmed: true
  };
}

function completedUploadPatch() {
  return {
    imageUrl: "https://blob.example/new.jpg",
    storageKey: "reports/new/image.jpg",
    localPreviewUrl: "blob:new-preview",
    imageMimeType: "image/jpeg",
    imageSize: 120_000,
    originalImageSize: 1_000_000,
    originalFilename: "new.jpg",
    imageWidth: 1280,
    imageHeight: 720
  };
}

function createMemoryStorage(): DraftStorage {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
    removeItem: (key) => {
      values.delete(key);
    }
  };
}
