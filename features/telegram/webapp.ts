"use client";

export type TelegramWebApp = {
  initData: string;
  platform?: string;
  version?: string;
  initDataUnsafe?: {
    user?: {
      language_code?: string;
    };
  };
  ready: () => void;
  expand: () => void;
  MainButton?: { hide: () => void };
};

export type TelegramDiagnostics = {
  telegramObjectAvailable: boolean;
  webAppAvailable: boolean;
  initDataPresent: boolean;
  initDataLength: number;
  platform: string | null;
  version: string | null;
};

export type TelegramInitDataResult =
  | { status: "ready"; initData: string; diagnostics: TelegramDiagnostics }
  | { status: "missing"; diagnostics: TelegramDiagnostics; outsideTelegram: boolean };

declare global {
  interface Window {
    Telegram?: { WebApp?: TelegramWebApp };
  }
}

export function getTelegramWebApp(): TelegramWebApp | null {
  return window.Telegram?.WebApp ?? null;
}

export function initializeTelegramApp() {
  const app = getTelegramWebApp();
  if (!app) return;
  try {
    app.ready();
    app.expand();
    app.MainButton?.hide();
  } catch {
    logTelegramDiagnostics("telegram_webapp_initialize_failed");
  }
}

export async function waitForTelegramInitData(timeoutMs = 2000): Promise<TelegramInitDataResult> {
  const startedAt = Date.now();
  initializeTelegramApp();

  while (Date.now() - startedAt <= timeoutMs) {
    const initData = getTelegramWebApp()?.initData;
    if (initData) {
      const diagnostics = getTelegramDiagnostics();
      logTelegramDiagnostics("telegram_init_data_ready", diagnostics);
      return { status: "ready", initData, diagnostics };
    }
    await sleep(100);
  }

  const diagnostics = getTelegramDiagnostics();
  logTelegramDiagnostics("telegram_init_data_missing", diagnostics);
  return { status: "missing", diagnostics, outsideTelegram: isOutsideTelegramContext() };
}

export function getTelegramDiagnostics(): TelegramDiagnostics {
  const app = getTelegramWebApp();
  return {
    telegramObjectAvailable: typeof window.Telegram === "object" && window.Telegram !== null,
    webAppAvailable: Boolean(app),
    initDataPresent: Boolean(app?.initData),
    initDataLength: app?.initData?.length ?? 0,
    platform: app?.platform ?? null,
    version: app?.version ?? null
  };
}

export function logTelegramDiagnostics(event: string, diagnostics = getTelegramDiagnostics()) {
  console.info(JSON.stringify({
    event,
    telegramObjectAvailable: diagnostics.telegramObjectAvailable,
    webAppAvailable: diagnostics.webAppAvailable,
    initDataPresent: diagnostics.initDataPresent,
    initDataLength: diagnostics.initDataLength,
    platform: diagnostics.platform,
    version: diagnostics.version
  }));
}

function isOutsideTelegramContext(): boolean {
  const app = getTelegramWebApp();
  if (app?.initData) return false;
  const launchParams = `${window.location.search}${window.location.hash}`;
  return !/tgWebApp(Data|Version|Platform|ThemeParams)/.test(launchParams);
}

function sleep(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}
