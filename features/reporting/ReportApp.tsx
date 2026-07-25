"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  Check,
  ChevronRight,
  Circle,
  CircleCheck,
  Clock3,
  FileText,
  Languages,
  Loader2,
  LocateFixed,
  MapPin,
  RefreshCw,
  Send,
  ShieldCheck,
  X,
  XCircle
} from "lucide-react";
import {
  departmentForCategory,
  requiresSafetyWarning,
  ticketCategories,
  ticketSeverities,
  type TicketCategory,
  type TicketSeverity,
  type TicketStatus
} from "@/lib/tickets/categories";
import type { IncidentAnalysis } from "@/lib/ai/schemas";
import { waitForTelegramInitData } from "@/features/telegram/webapp";
import { formatLocalizedDate, formatLocalizedDateTime, type Locale } from "@/lib/i18n/config";
import { useI18n, type Dictionary } from "@/lib/i18n/provider";
import { apiRequest } from "./api-client";
import {
  applyCompletedUploadToDraft,
  createPersistedReportDraft,
  isEmptyReportDraft,
  persistReportDraft,
  readPersistedReportDraft,
  reportDraftStorageKey,
  resetReportDraft,
  revokeLocalObjectUrl,
  shouldResetDraftForInitialReportView,
  type ReportDraft
} from "./draft-state";
import { uploadAcceptAttribute } from "@/lib/storage/upload-rules";
import {
  compressImageForUpload,
  formatFileSize,
  type ImageProcessingStage,
  uploadReportImage,
  validateSourceImage
} from "./image-upload";
import { previousReportStep, type ReportStep } from "./report-flow";

const LeafletMap = dynamic(() => import("@/components/LeafletMap").then((module) => module.LeafletMap), {
  ssr: false,
  loading: () => <div className="map-shell" aria-hidden="true" />
});

type AuthState = { status: "loading" } | { status: "ready"; token: string } | { status: "error"; message: string };
type TicketDto = {
  id: string;
  publicTicketId: string;
  imageUrl: string;
  imageMimeType?: string | null;
  imageSize?: number | null;
  latitude: number;
  longitude: number;
  address: string | null;
  category: TicketCategory;
  categoryLabelUz: string;
  severity: TicketSeverity;
  departmentCode: string;
  departmentNameUz: string;
  description: string;
  aiDescription: string | null;
  aiConfidence: number | null;
  status: TicketStatus;
  adminDeliveryError: string | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  statusEvents: Array<{ id: string; previousStatus: string | null; newStatus: string; changedBy: string; createdAt: string }>;
};

const defaultPosition = { lat: 41.3111, lng: 69.2797 };
type UploadState = { stage: "idle" | ImageProcessingStage | "uploading"; progress: number | null; originalSize: number | null; processedSize: number | null };

export function ReportApp({ initialView, initialTicketId }: { initialView: ReportStep; initialTicketId?: string }) {
  const { locale, dictionary: t, setLocale } = useI18n();
  const [step, setStep] = useState<ReportStep>(initialView);
  const [auth, setAuth] = useState<AuthState>({ status: "loading" });
  const [draft, setDraft] = useDraftState(initialView);
  const [tickets, setTickets] = useState<TicketDto[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<TicketDto | null>(null);
  const [createdTicket, setCreatedTicket] = useState<TicketDto | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploadState, setUploadState] = useState<UploadState>({ stage: "idle", progress: null, originalSize: null, processedSize: null });
  const [pendingImageFile, setPendingImageFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const uploadGenerationRef = useRef(0);

  useEffect(() => {
    let cancelled = false;

    async function authenticateTelegramSession() {
      try {
        const initDataResult = await waitForTelegramInitData();
        const body = initDataResult.status === "ready"
          ? { initData: initDataResult.initData }
          : createDevelopmentMockAuthBody(initDataResult.outsideTelegram);

        if (!body) {
          if (!cancelled) setAuth({ status: "error", message: t.errors.telegramContextMissing });
          return;
        }

        const response = await apiRequest<{ token: string }>("/api/auth/telegram", {
          method: "POST",
          body: JSON.stringify(body)
        });
        if (!cancelled) setAuth({ status: "ready", token: response.token });
      } catch (caught) {
        if (!cancelled) setAuth({ status: "error", message: localizedError(caught, t, t.errors.authFailed) });
      }
    }

    void authenticateTelegramSession();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (auth.status !== "ready") return;
    if (step === "home" || step === "reports") void loadTickets(auth.token);
    if (initialTicketId && step === "detail") void openTicket(initialTicketId, auth.token);
  }, [auth, step, initialTicketId]);

  async function loadTickets(token: string) {
    try {
      const response = await apiRequest<{ tickets: TicketDto[] }>("/api/tickets/my", { token });
      setTickets(response.tickets);
    } catch (caught) {
      setError(localizedError(caught, t, t.reports.errorTitle));
    }
  }

  async function uploadImage(file: File) {
    setError(null);
    const validation = validateSourceImage(file);
    if (!validation.ok) return setError(errorMessageByCode(validation.code, t) ?? t.errors.invalidImage);
    if (auth.status !== "ready") return setError(t.errors.authNotReady);
    const uploadGeneration = uploadGenerationRef.current + 1;
    uploadGenerationRef.current = uploadGeneration;
    setPendingImageFile(file);
    setBusy(true);
    const preview = URL.createObjectURL(file);
    setUploadState({ stage: "preparing", progress: null, originalSize: file.size, processedSize: null });
    setDraft((current) => {
      revokeLocalObjectUrl(current.localPreviewUrl);
      return {
        ...current,
        imageUrl: null,
        storageKey: null,
        localPreviewUrl: preview,
        imageMimeType: null,
        imageSize: null,
        originalImageSize: file.size,
        originalFilename: file.name,
        imageWidth: null,
        imageHeight: null,
        analysis: null,
        description: "",
        lowConfidenceConfirmed: false
      };
    });
    try {
      const compressed = await compressImageForUpload(file, {
        onStage: (stage) => {
          if (uploadGenerationRef.current === uploadGeneration) {
            setUploadState((current) => ({ ...current, stage, progress: null }));
          }
        }
      });
      if (uploadGenerationRef.current !== uploadGeneration) {
        revokeLocalObjectUrl(preview);
        return;
      }
      setUploadState({ stage: "uploading", progress: 0, originalSize: compressed.originalSize, processedSize: compressed.compressedSize });
      const uploaded = await uploadReportImage({
        file: compressed.file,
        token: auth.token,
        onProgress: (progress) => {
          if (uploadGenerationRef.current === uploadGeneration) {
            setUploadState((current) => ({ ...current, stage: "uploading", progress }));
          }
        }
      });
      if (uploadGenerationRef.current !== uploadGeneration) {
        revokeLocalObjectUrl(preview);
        return;
      }
      setDraft((current) => applyCompletedUploadToDraft({
        current,
        uploadGeneration,
        currentGeneration: uploadGenerationRef.current,
        patch: {
          imageUrl: uploaded.imageUrl,
          storageKey: uploaded.storageKey,
          localPreviewUrl: preview,
          imageMimeType: uploaded.mimeType,
          imageSize: uploaded.size,
          originalImageSize: compressed.originalSize,
          originalFilename: compressed.originalFilename,
          imageWidth: compressed.width,
          imageHeight: compressed.height
        }
      }));
      setPendingImageFile(null);
    } catch (caught) {
      if (uploadGenerationRef.current === uploadGeneration) {
        setError(localizedError(caught, t, uploadFallbackMessage(caught, t)));
      }
    } finally {
      if (uploadGenerationRef.current === uploadGeneration) {
        setBusy(false);
        setUploadState((current) => ({ ...current, stage: "idle", progress: null }));
      }
    }
  }

  function resetCurrentReportDraft() {
    uploadGenerationRef.current += 1;
    setPendingImageFile(null);
    setError(null);
    setBusy(false);
    setUploadState({ stage: "idle", progress: null, originalSize: null, processedSize: null });
    setDraft((current) => resetReportDraft({
      current,
      localStorage,
      sessionStorage
    }));
  }

  function startNewReport() {
    resetCurrentReportDraft();
    setCreatedTicket(null);
    setSelectedTicket(null);
    setStep("upload");
  }

  function cancelReport() {
    resetCurrentReportDraft();
    setStep("home");
  }

  function goBack() {
    setError(null);
    setStep(previousReportStep(step));
  }

  function requestLocation() {
    setError(null);
    if (!navigator.geolocation) return setError(t.errors.geolocationUnsupported);
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setDraft((current) => ({ ...current, location: { lat: position.coords.latitude, lng: position.coords.longitude } }));
        setBusy(false);
      },
      () => {
        setError(t.errors.geolocationDenied);
        setBusy(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  }

  async function analyzeDraft() {
    if (auth.status !== "ready" || !draft.imageUrl || !draft.location) return setError(t.errors.imageAndLocationRequired);
    setStep("analyzing");
    setError(null);
    try {
      const analysis = await apiRequest<IncidentAnalysis>("/api/ai/analyze", {
        method: "POST",
        token: auth.token,
        body: JSON.stringify({ imageUrl: draft.imageUrl, latitude: draft.location.lat, longitude: draft.location.lng, language: locale })
      });
      setDraft((current) => ({ ...current, analysis, category: analysis.category, severity: analysis.severity, description: analysis.descriptionUz, lowConfidenceConfirmed: analysis.confidence >= 0.55 }));
      setStep("review");
    } catch (caught) {
      setDraft((current) => ({ ...current, analysis: null, category: "other", severity: "medium", description: current.description || t.errors.manualDescription, lowConfidenceConfirmed: false }));
      setError(localizedError(caught, t, t.errors.aiFailed));
      setStep("review");
    }
  }

  async function submitTicket() {
    if (auth.status !== "ready" || !draft.imageUrl || !draft.storageKey || !draft.location) return setError(t.errors.imageAndLocationRequired);
    if (draft.description.trim().length < 10) return setError(t.errors.descriptionTooShort);
    if (draft.analysis && draft.analysis.confidence < 0.55 && !draft.lowConfidenceConfirmed) return setError(t.errors.lowConfidence);
    setBusy(true);
    try {
      const department = departmentForCategory(draft.category);
      const response = await apiRequest<{ ticket: TicketDto; idempotent: boolean }>("/api/tickets", {
        method: "POST",
        token: auth.token,
        body: JSON.stringify({
          idempotencyKey: draft.idempotencyKey,
          imageUrl: draft.imageUrl,
          storageKey: draft.storageKey,
          imageMimeType: draft.imageMimeType,
          imageSize: draft.imageSize,
          latitude: draft.location.lat,
          longitude: draft.location.lng,
          address: draft.address,
          category: draft.category,
          severity: draft.severity,
          departmentCode: department.code,
          description: draft.description.trim(),
          aiDescription: draft.analysis?.descriptionUz ?? null,
          aiConfidence: draft.analysis?.confidence ?? null
        })
      });
      setCreatedTicket(response.ticket);
      setSelectedTicket(response.ticket);
      resetCurrentReportDraft();
      setStep("created");
    } catch (caught) {
      setError(localizedError(caught, t, t.errors.ticketCreateFailed));
    } finally {
      setBusy(false);
    }
  }

  async function openTicket(publicTicketId: string, token = auth.status === "ready" ? auth.token : "") {
    if (!token) return;
    setBusy(true);
    try {
      const response = await apiRequest<{ ticket: TicketDto }>(`/api/tickets/${publicTicketId}`, { token });
      setSelectedTicket(response.ticket);
      setStep("detail");
    } catch (caught) {
      setError(localizedError(caught, t, t.errors.ticketOpenFailed));
    } finally {
      setBusy(false);
    }
  }

  const openCount = tickets.filter((ticket) => !["resolved", "rejected"].includes(ticket.status)).length;

  if (auth.status === "loading") {
    return <Shell><CenteredState icon={<Loader2 className="spin" />} title={t.common.loading} text={t.errors.authChecking} /></Shell>;
  }

  if (auth.status === "error") {
    return (
      <Shell>
        <CenteredState
          icon={<AlertTriangle />}
          title={t.errors.authTitle}
          text={auth.message || t.errors.authFailed}
          action={<button className="button primary" onClick={() => location.reload()}>{t.common.retry}</button>}
        />
      </Shell>
    );
  }

  return (
    <Shell>
      <AppHeader locale={locale} setLocale={setLocale} showBack={step !== "home"} onBack={goBack} t={t} />
      {error && <InlineAlert message={error} onClose={() => setError(null)} t={t} />}
      {step === "home" && <HomeScreen openCount={openCount} tickets={tickets.slice(0, 3)} locale={locale} t={t} onStart={startNewReport} onReports={() => setStep("reports")} onTicket={(id) => void openTicket(id)} />}
      {step === "upload" && <UploadScreen draft={draft} busy={busy} uploadState={uploadState} t={t} onFile={uploadImage} onRetry={pendingImageFile ? () => { void uploadImage(pendingImageFile); } : undefined} onNext={() => setStep("location")} onReplace={() => {
        uploadGenerationRef.current += 1;
        setPendingImageFile(null);
        setBusy(false);
        setUploadState({ stage: "idle", progress: null, originalSize: null, processedSize: null });
        setDraft((current) => {
          revokeLocalObjectUrl(current.localPreviewUrl);
          return { ...current, imageUrl: null, storageKey: null, localPreviewUrl: null, imageMimeType: null, imageSize: null, originalImageSize: null, originalFilename: null, imageWidth: null, imageHeight: null };
        });
      }} onCancel={cancelReport} />}
      {step === "location" && <LocationScreen draft={draft} busy={busy} t={t} onRequestLocation={requestLocation} onLocationChange={(location) => setDraft((current) => ({ ...current, location }))} onNext={analyzeDraft} />}
      {step === "analyzing" && <AnalyzingScreen t={t} />}
      {step === "review" && <ReviewScreen draft={draft} busy={busy} t={t} onDraft={setDraft} onBackLocation={() => setStep("location")} onSubmit={submitTicket} />}
      {step === "created" && createdTicket && <CreatedScreen ticket={createdTicket} t={t} onDetail={() => setStep("detail")} onNew={startNewReport} onHome={() => setStep("home")} />}
      {step === "reports" && <ReportsScreen tickets={tickets} busy={busy} locale={locale} t={t} onRefresh={() => void loadTickets(auth.token)} onTicket={(id) => void openTicket(id)} onStart={startNewReport} />}
      {step === "detail" && selectedTicket && <TicketDetail ticket={selectedTicket} locale={locale} t={t} />}
    </Shell>
  );
}

function createDevelopmentMockAuthBody(outsideTelegram: boolean): { devMock: true } | null {
  if (process.env.NODE_ENV === "production" || !outsideTelegram) return null;
  return { devMock: true };
}

function useDraftState(initialView: ReportStep) {
  const [draft, setDraft] = useState<ReportDraft>(() => {
    const localStorage = getBrowserLocalStorage();
    const sessionStorage = getBrowserSessionStorage();
    if (shouldResetDraftForInitialReportView({ initialView, navigationType: getBrowserNavigationType() })) {
      return resetReportDraft({
        current: readPersistedReportDraft(localStorage),
        localStorage,
        sessionStorage
      });
    }
    return readPersistedReportDraft(localStorage);
  });
  useEffect(() => {
    const storage = getBrowserLocalStorage();
    try {
      persistReportDraft(draft, storage);
    } catch (error) {
      if (isStorageQuotaError(error)) {
        const lightDraft = createPersistedReportDraft({ ...draft, imageUrl: null, storageKey: null, localPreviewUrl: null });
        if (isEmptyReportDraft(lightDraft)) storage?.removeItem(reportDraftStorageKey);
        else storage?.setItem(reportDraftStorageKey, JSON.stringify(lightDraft));
        return;
      }
      throw error;
    }
  }, [draft]);
  return [draft, setDraft] as const;
}

function getBrowserLocalStorage() {
  return typeof window === "undefined" ? null : window.localStorage;
}

function getBrowserSessionStorage() {
  return typeof window === "undefined" ? null : window.sessionStorage;
}

function getBrowserNavigationType(): string | null {
  if (typeof performance === "undefined" || typeof performance.getEntriesByType !== "function") return null;
  const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  return navigation?.type ?? null;
}

function isStorageQuotaError(error: unknown): boolean {
  return error instanceof DOMException && (error.name === "QuotaExceededError" || error.name === "NS_ERROR_DOM_QUOTA_REACHED");
}

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="app-shell"><div className="app-frame">{children}</div></main>;
}

function AppHeader({ locale, setLocale, showBack, onBack, t }: {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  showBack: boolean;
  onBack: () => void;
  t: Dictionary;
}) {
  return (
    <header className="app-header">
      {showBack ? (
        <button className="back-button" onClick={onBack}><ArrowLeft size={18} /> {t.common.back}</button>
      ) : (
        <div className="mini-brand"><span>MF</span><strong>{t.product.name}</strong></div>
      )}
      <label className="language-switcher">
        <Languages size={16} />
        <span className="sr-only">{t.language.label}</span>
        <select value={locale} onChange={(event) => setLocale(event.target.value as Locale)} aria-label={t.language.label}>
          <option value="uz">{t.language.uz}</option>
          <option value="ru">{t.language.ru}</option>
        </select>
      </label>
    </header>
  );
}

function HomeScreen({ openCount, tickets, locale, t, onStart, onReports, onTicket }: {
  openCount: number;
  tickets: TicketDto[];
  locale: Locale;
  t: Dictionary;
  onStart: () => void;
  onReports: () => void;
  onTicket: (id: string) => void;
}) {
  return (
    <section className="screen home-screen">
      <div className="hero-panel">
        <div className="brand-row">
          <div className="brand-mark">MF</div>
          <div>
            <p className="brand-caption">{t.product.short}</p>
            <h1>{t.home.title}</h1>
          </div>
        </div>
        <p>{t.home.subtitle}</p>
        <button className="button primary large" onClick={onStart}><Camera size={20} /> {t.home.primary}</button>
      </div>
      <div className="quick-steps" aria-label={t.home.title}>
        <InfoTile icon={<Camera size={18} />} label={t.home.step1Title} value={t.home.step1Text} />
        <InfoTile icon={<MapPin size={18} />} label={t.home.step2Title} value={t.home.step2Text} />
        <InfoTile icon={<ShieldCheck size={18} />} label={t.home.step3Title} value={t.home.step3Text} />
      </div>
      <div className="reports-overview">
        <div className="section-head">
          <h2>{t.home.myReports}</h2>
          <button className="text-button" onClick={onReports}>{t.common.all}</button>
        </div>
        <div className="count-strip"><span>{openCount}</span><p>{t.home.openReports}</p></div>
        {tickets.length ? (
          <div className="ticket-list">{tickets.map((ticket) => <TicketRow key={ticket.id} ticket={ticket} locale={locale} t={t} onClick={() => onTicket(ticket.publicTicketId)} />)}</div>
        ) : (
          <EmptyState title={t.home.emptyTitle} text={t.home.emptyText} action={<button className="button secondary" onClick={onStart}>{t.home.primary}</button>} />
        )}
      </div>
    </section>
  );
}

function UploadScreen({ draft, busy, uploadState, t, onFile, onRetry, onNext, onReplace, onCancel }: {
  draft: ReportDraft;
  busy: boolean;
  uploadState: UploadState;
  t: Dictionary;
  onFile: (file: File) => void;
  onRetry: (() => void) | undefined;
  onNext: () => void;
  onReplace: () => void;
  onCancel: () => void;
}) {
  const previewUrl = draft.localPreviewUrl ?? draft.imageUrl;
  return (
    <section className="screen upload-screen">
      <ProgressSteps active="photo" t={t} />
      <ScreenTitle title={t.upload.title} text={t.upload.text} />
      {previewUrl ? (
        <div className="preview-block">
          <div className="image-preview-frame">
            <img src={previewUrl} alt={t.upload.previewAlt} />
          </div>
          <div className="preview-actions">
            <button className="button secondary" onClick={onReplace} disabled={busy}><RefreshCw size={18} /> {t.upload.replace}</button>
            {!draft.imageUrl && onRetry && <button className="button text" onClick={onRetry} disabled={busy}>{t.common.retry}</button>}
          </div>
        </div>
      ) : (
        <label className="upload-target">
          <span className="upload-icon"><Camera size={30} /></span>
          <span>{t.upload.chooser}</span>
          <small>{t.upload.helper}</small>
          <input type="file" accept={uploadAcceptAttribute} capture="environment" disabled={busy} onChange={(event) => { const file = event.target.files?.[0]; if (file) void onFile(file); event.currentTarget.value = ""; }} />
        </label>
      )}
      {(draft.originalImageSize || draft.imageSize || uploadState.originalSize || uploadState.processedSize || busy) && (
        <div className="upload-meta" aria-live="polite">
          {(draft.originalImageSize || uploadState.originalSize) && <span>{t.upload.originalSize}: {formatFileSize(draft.originalImageSize ?? uploadState.originalSize ?? 0)}</span>}
          {(draft.imageSize || uploadState.processedSize) && <span>{t.upload.uploadedSize}: {formatFileSize(draft.imageSize ?? uploadState.processedSize ?? 0)}</span>}
          {draft.imageWidth && draft.imageHeight && <span>{t.upload.dimensions}: {draft.imageWidth} × {draft.imageHeight}</span>}
          {busy && <span>{uploadStageLabel(uploadState.stage, t)}{typeof uploadState.progress === "number" ? ` ${Math.round(uploadState.progress)}%` : ""}</span>}
        </div>
      )}
      <button className="button text large" type="button" disabled={busy} onClick={onCancel}>{t.common.cancel}</button>
      <BottomAction><button className="button primary large" disabled={!draft.imageUrl || busy} onClick={onNext}>{busy ? <Loader2 className="spin" size={20} /> : <ChevronRight size={20} />} {t.common.continue}</button></BottomAction>
    </section>
  );
}

function uploadStageLabel(stage: UploadState["stage"], t: Dictionary): string {
  if (stage === "preparing") return t.upload.preparing;
  if (stage === "converting") return t.upload.converting;
  if (stage === "optimizing") return t.upload.optimizing;
  if (stage === "uploading") return t.upload.uploading;
  return t.upload.preparing;
}

function LocationScreen({ draft, busy, t, onRequestLocation, onLocationChange, onNext }: {
  draft: ReportDraft;
  busy: boolean;
  t: Dictionary;
  onRequestLocation: () => void;
  onLocationChange: (location: { lat: number; lng: number }) => void;
  onNext: () => void;
}) {
  const position = draft.location ?? defaultPosition;
  return (
    <section className="screen">
      <ProgressSteps active="location" t={t} />
      <ScreenTitle title={t.location.title} text={t.location.text} />
      <button className="button secondary large" onClick={onRequestLocation} disabled={busy}>{busy ? <Loader2 className="spin" size={18} /> : <LocateFixed size={18} />} {t.location.detect}</button>
      <LeafletMap position={position} selected={Boolean(draft.location)} onChange={onLocationChange} hint={t.location.mapHint} />
      <div className="location-summary" aria-live="polite">
        <strong>{draft.location ? t.location.summary : t.location.mapHint}</strong>
        {draft.location ? (
          <div className="coordinate-readout">
            <span><small>{t.location.latitude}</small>{draft.location.lat.toFixed(6)}</span>
            <span><small>{t.location.longitude}</small>{draft.location.lng.toFixed(6)}</span>
          </div>
        ) : <p>{t.location.mapUnavailable}</p>}
      </div>
      <BottomAction><button className="button primary large" disabled={!draft.location} onClick={onNext}><Check size={20} /> {t.location.analyze}</button></BottomAction>
    </section>
  );
}

function AnalyzingScreen({ t }: { t: Dictionary }) {
  const labels = useMemo(() => [t.analysis.title1, t.analysis.title2, t.analysis.title3], [t]);
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const interval = window.setInterval(() => setIndex((current) => (current + 1) % labels.length), 1600);
    return () => window.clearInterval(interval);
  }, [labels.length]);
  return (
    <section className="screen">
      <ProgressSteps active="analysis" t={t} />
      <CenteredState icon={<Loader2 className="spin" />} title={labels[index] ?? t.analysis.title1} text={t.analysis.text} />
    </section>
  );
}

function ReviewScreen({ draft, busy, t, onDraft, onBackLocation, onSubmit }: {
  draft: ReportDraft;
  busy: boolean;
  t: Dictionary;
  onDraft: React.Dispatch<React.SetStateAction<ReportDraft>>;
  onBackLocation: () => void;
  onSubmit: () => void;
}) {
  const confidence = draft.analysis?.confidence ?? null;
  const canSubmit = Boolean(draft.imageUrl && draft.location && draft.description.trim().length >= 10 && (!confidence || confidence >= 0.55 || draft.lowConfidenceConfirmed));
  return (
    <section className="screen">
      <ProgressSteps active="review" t={t} />
      <ScreenTitle title={t.review.title} text={t.review.text} />
      {draft.imageUrl && <img className="review-image" src={draft.localPreviewUrl ?? draft.imageUrl} alt={t.upload.previewAlt} />}
      {(requiresSafetyWarning(draft.category, draft.severity) || Boolean(draft.analysis?.safetyWarning)) && <SafetyWarning t={t} />}
      {confidence !== null && confidence < 0.55 && <div className="notice warning"><AlertTriangle size={18} /><div><strong>{t.review.lowConfidenceTitle}</strong><p>{t.review.lowConfidenceText}</p></div></div>}
      <div className="form-grid">
        <label className="field"><span>{t.review.category}</span><select value={draft.category} onChange={(event) => onDraft((current) => ({ ...current, category: event.target.value as TicketCategory }))}>{ticketCategories.map((category) => <option key={category} value={category}>{t.category[category]}</option>)}</select></label>
        <label className="field"><span>{t.review.severity}</span><select value={draft.severity} onChange={(event) => onDraft((current) => ({ ...current, severity: event.target.value as TicketSeverity }))}>{ticketSeverities.map((severity) => <option key={severity} value={severity}>{t.severity[severity]}</option>)}</select></label>
      </div>
      <div className="info-grid">
        <InfoTile label={t.review.department} value={t.department[draft.category]} />
        <InfoTile label={t.review.confidence} value={confidence === null ? t.common.manual : `${Math.round(confidence * 100)}%`} />
      </div>
      <label className="field"><span>{t.review.officialDescription}</span><textarea rows={6} value={draft.description} onChange={(event) => onDraft((current) => ({ ...current, description: event.target.value }))} /></label>
      {draft.location && (
        <section className="compact-section">
          <div className="section-head"><h2>{t.review.location}</h2><button className="text-button" onClick={onBackLocation}>{t.common.edit}</button></div>
          <LeafletMap position={draft.location} selected onChange={(location) => onDraft((current) => ({ ...current, location }))} compact hint={t.location.mapHint} />
        </section>
      )}
      {confidence !== null && confidence < 0.55 && <label className="checkbox-line"><input type="checkbox" checked={draft.lowConfidenceConfirmed} onChange={(event) => onDraft((current) => ({ ...current, lowConfidenceConfirmed: event.target.checked }))} /><span>{t.review.lowConfidenceConfirm}</span></label>}
      <BottomAction><button className="button primary large" disabled={!canSubmit || busy} onClick={onSubmit}>{busy ? <Loader2 className="spin" size={20} /> : <Send size={20} />} {t.review.submit}</button></BottomAction>
    </section>
  );
}

function CreatedScreen({ ticket, t, onDetail, onNew, onHome }: {
  ticket: TicketDto;
  t: Dictionary;
  onDetail: () => void;
  onNew: () => void;
  onHome: () => void;
}) {
  return (
    <section className="screen">
      <ProgressSteps active="submitted" t={t} />
      <CenteredState icon={<CircleCheck />} title={t.success.title} text={`${t.success.ticketLabel} ${ticket.publicTicketId}`} />
      {ticket.adminDeliveryError && <InlineAlert message={t.success.adminWarning} t={t} />}
      <div className="info-grid"><InfoTile label={t.detail.currentStatus} value={t.status[ticket.status]} /><InfoTile label={t.review.department} value={t.department[ticket.category]} /></div>
      <button className="button primary large" onClick={onDetail}><FileText size={20} /> {t.success.viewTicket}</button>
      <button className="button secondary large" onClick={onNew}><Camera size={20} /> {t.success.newReport}</button>
      <button className="button text large" onClick={onHome}>{t.success.home}</button>
    </section>
  );
}

function ReportsScreen({ tickets, busy, locale, t, onRefresh, onTicket, onStart }: {
  tickets: TicketDto[];
  busy: boolean;
  locale: Locale;
  t: Dictionary;
  onRefresh: () => void;
  onTicket: (id: string) => void;
  onStart: () => void;
}) {
  return (
    <section className="screen">
      <div className="section-head top">
        <ScreenTitle title={t.reports.title} text={t.reports.text} />
        <button className="icon-button" onClick={onRefresh} disabled={busy} aria-label={t.common.refresh}><RefreshCw className={busy ? "spin" : ""} size={18} /></button>
      </div>
      {tickets.length ? (
        <div className="ticket-list">{tickets.map((ticket) => <TicketRow key={ticket.id} ticket={ticket} locale={locale} t={t} onClick={() => onTicket(ticket.publicTicketId)} />)}</div>
      ) : (
        <EmptyState title={t.reports.emptyTitle} text={t.reports.emptyText} action={<button className="button primary" onClick={onStart}>{t.home.primary}</button>} />
      )}
    </section>
  );
}

function TicketDetail({ ticket, locale, t }: { ticket: TicketDto; locale: Locale; t: Dictionary }) {
  return (
    <section className="screen">
      <ScreenTitle title={ticket.publicTicketId} text={t.status[ticket.status]} />
      <StatusBadge status={ticket.status} t={t} />
      <img className="review-image" src={ticket.imageUrl} alt={`${ticket.publicTicketId} ${t.detail.imageAlt}`} />
      {requiresSafetyWarning(ticket.category, ticket.severity) && <SafetyWarning t={t} />}
      <div className="info-grid">
        <InfoTile label={t.review.category} value={t.category[ticket.category]} />
        <InfoTile label={t.review.severity} value={t.severity[ticket.severity]} badge={<SeverityBadge severity={ticket.severity} t={t} />} />
        <InfoTile label={t.review.department} value={t.department[ticket.category]} />
        <InfoTile label={t.review.confidence} value={ticket.aiConfidence === null ? t.common.manual : `${Math.round(ticket.aiConfidence * 100)}%`} />
      </div>
      <section className="compact-section"><h2>{t.review.description}</h2><div className="description-box">{ticket.description}</div></section>
      <section className="compact-section">
        <h2>{t.review.location}</h2>
        <LeafletMap position={{ lat: ticket.latitude, lng: ticket.longitude }} selected compact locked onChange={() => undefined} hint={t.location.mapHint} />
        <div className="coordinate-readout">
          <span><small>{t.location.latitude}</small>{ticket.latitude.toFixed(6)}</span>
          <span><small>{t.location.longitude}</small>{ticket.longitude.toFixed(6)}</span>
        </div>
      </section>
      <section className="timeline">
        <h2>{t.detail.statusHistory}</h2>
        {ticket.statusEvents.length ? ticket.statusEvents.map((event) => {
          const status = event.newStatus as TicketStatus;
          return (
            <div key={event.id} className="timeline-row">
              <StatusIcon status={status} />
              <div><strong>{t.status[status]}</strong><p>{formatLocalizedDateTime(event.createdAt, locale)}</p></div>
            </div>
          );
        }) : <p>{t.detail.noHistory}</p>}
      </section>
      <InfoTile label={t.detail.createdAt} value={formatLocalizedDate(ticket.createdAt, locale)} />
    </section>
  );
}

function TicketRow({ ticket, locale, t, onClick }: { ticket: TicketDto; locale: Locale; t: Dictionary; onClick: () => void }) {
  return (
    <button className="ticket-row" onClick={onClick}>
      <img src={ticket.imageUrl} alt="" />
      <span className="ticket-main">
        <strong>{ticket.publicTicketId}</strong>
        <small>{t.category[ticket.category]} · {t.severity[ticket.severity]} · {formatLocalizedDate(ticket.createdAt, locale)}</small>
      </span>
      <StatusBadge status={ticket.status} t={t} />
    </button>
  );
}

function ProgressSteps({ active, t }: { active: keyof Dictionary["steps"]; t: Dictionary }) {
  const keys: Array<keyof Dictionary["steps"]> = ["photo", "location", "analysis", "review", "submitted"];
  const activeIndex = keys.indexOf(active);
  return (
    <ol className="progress-steps" aria-label={t.review.title}>
      {keys.map((key, index) => <li key={key} className={index <= activeIndex ? "active" : ""}><span>{index + 1}</span><p>{t.steps[key]}</p></li>)}
    </ol>
  );
}

function StatusBadge({ status, t }: { status: TicketStatus; t: Dictionary }) {
  return <span className={`status-badge ${status}`}><StatusIcon status={status} />{t.status[status]}</span>;
}

function SeverityBadge({ severity, t }: { severity: TicketSeverity; t: Dictionary }) {
  return <span className={`severity-badge ${severity}`}>{t.severity[severity]}</span>;
}

function StatusIcon({ status }: { status: TicketStatus }) {
  if (status === "resolved") return <CircleCheck size={14} aria-hidden="true" />;
  if (status === "rejected") return <XCircle size={14} aria-hidden="true" />;
  if (status === "accepted" || status === "in_progress") return <Clock3 size={14} aria-hidden="true" />;
  return <Circle size={14} aria-hidden="true" />;
}

function ScreenTitle({ title, text }: { title: string; text?: string }) {
  return <div className="screen-title"><h1>{title}</h1>{text && <p>{text}</p>}</div>;
}

function InfoTile({ label, value, icon, badge }: { label: string; value: string; icon?: React.ReactNode; badge?: React.ReactNode }) {
  return <div className="info-tile">{icon && <span className="tile-icon">{icon}</span>}<span>{label}</span><strong>{value}</strong>{badge}</div>;
}

function EmptyState({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) {
  return <div className="empty-state"><FileText size={24} /><strong>{title}</strong><p>{text}</p>{action}</div>;
}

function CenteredState({ icon, title, text, action }: { icon: React.ReactNode; title: string; text?: string; action?: React.ReactNode }) {
  return <div className="centered-state" aria-live="polite"><div className="state-icon">{icon}</div><h1>{title}</h1>{text && <p>{text}</p>}{action}</div>;
}

function InlineAlert({ message, t, onClose }: { message: string; t: Dictionary; onClose?: () => void }) {
  return <div className="inline-alert" role="alert"><AlertTriangle size={18} /><p>{message}</p>{onClose && <button onClick={onClose} aria-label={t.common.close}><X size={16} /></button>}</div>;
}

function SafetyWarning({ t }: { t: Dictionary }) {
  return <div className="notice danger"><AlertTriangle size={18} /><p>{t.safety.warning}</p></div>;
}

function BottomAction({ children }: { children: React.ReactNode }) {
  return <div className="bottom-action">{children}</div>;
}

function localizedError(error: unknown, t: Dictionary, fallback: string) {
  const code = error && typeof error === "object" && "code" in error && typeof error.code === "string" ? error.code : null;
  const messageCode = error instanceof Error ? error.message : null;
  const mappedFromMessage = messageCode ? errorMessageByCode(messageCode, t) : null;
  if (mappedFromMessage) return mappedFromMessage;
  const mapped = code ? errorMessageByCode(code, t) : null;
  if (mapped) return mapped;
  return fallback || t.errors.requestFailed;
}

function uploadFallbackMessage(error: unknown, t: Dictionary): string {
  if (error instanceof Error && error.message === "IMAGE_PROCESSING_FAILED") return t.errors.compressionFailed;
  if (error instanceof Error && error.message === "UPLOAD_TOO_LARGE") return t.errors.oversizedImage;
  if (error instanceof Error && error.message === "SOURCE_IMAGE_TOO_LARGE") return t.errors.oversizedImage;
  if (error instanceof Error && error.message === "UPLOAD_TYPE_INVALID") return t.errors.invalidImage;
  if (error instanceof Error && error.message === "IMAGE_CORRUPT") return t.errors.corruptImage;
  if (error instanceof Error && error.message === "HEIC_CONVERSION_FAILED") return t.errors.heicConversionFailed;
  if (error instanceof Error && error.message === "TIFF_CONVERSION_FAILED") return t.errors.tiffConversionFailed;
  if (error instanceof TypeError) return t.errors.networkInterrupted;
  return t.errors.uploadFailed;
}

function errorMessageByCode(code: string, t: Dictionary): string | null {
  const map: Record<string, string> = {
    AUTH_REQUIRED: t.errors.authFailed,
    AUTH_INVALID: t.errors.authFailed,
    DEV_AUTH_DISABLED: t.errors.authFailed,
    TELEGRAM_INIT_DATA_MISSING: t.errors.telegramContextMissing,
    INVALID_TELEGRAM_DATA: t.errors.authFailed,
    TELEGRAM_SIGNATURE_INVALID: t.errors.authFailed,
    TELEGRAM_SESSION_EXPIRED: t.errors.authFailed,
    UPLOAD_TYPE_INVALID: t.errors.invalidImage,
    SOURCE_IMAGE_TOO_LARGE: t.errors.oversizedImage,
    UPLOAD_TOO_LARGE: t.errors.oversizedImage,
    IMAGE_COMPRESSION_FAILED: t.errors.compressionFailed,
    IMAGE_PROCESSING_FAILED: t.errors.compressionFailed,
    IMAGE_CORRUPT: t.errors.corruptImage,
    IMAGE_TOO_MANY_PIXELS: t.errors.oversizedImage,
    HEIC_CONVERSION_FAILED: t.errors.heicConversionFailed,
    TIFF_CONVERSION_FAILED: t.errors.tiffConversionFailed,
    BLOB_TOKEN_FAILED: t.errors.blobTokenFailed,
    UPLOAD_CLIENT_PAYLOAD_INVALID: t.errors.blobTokenFailed,
    UPLOAD_PATH_INVALID: t.errors.blobTokenFailed,
    STORAGE_NOT_CONFIGURED: t.errors.uploadFailed,
    AI_TIMEOUT: t.errors.aiFailed,
    AI_INVALID_RESPONSE: t.errors.aiFailed,
    AI_PROVIDER_FAILED: t.errors.aiFailed,
    AI_EMPTY_RESPONSE: t.errors.aiFailed,
    TICKET_NOT_FOUND: t.detail.notFound,
    VALIDATION_FAILED: t.errors.requestFailed
  };
  return map[code] ?? null;
}
