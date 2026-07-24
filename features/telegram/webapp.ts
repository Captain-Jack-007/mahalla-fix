"use client";

export type TelegramWebApp = {
  initData: string;
  initDataUnsafe?: {
    user?: {
      language_code?: string;
    };
  };
  ready: () => void;
  expand: () => void;
  MainButton?: { hide: () => void };
};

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
  app.ready();
  app.expand();
  app.MainButton?.hide();
}
