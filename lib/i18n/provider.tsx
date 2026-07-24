"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { getTelegramWebApp } from "@/features/telegram/webapp";
import { defaultLocale, isLocale, localeFromTelegram, localeStorageKey, type Locale } from "./config";
import { dictionaries, type Dictionary } from "./dictionaries";
type I18nContextValue = {
  locale: Locale;
  dictionary: Dictionary;
  setLocale: (locale: Locale) => void;
};

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(defaultLocale);

  useEffect(() => {
    const saved = window.localStorage.getItem(localeStorageKey);
    if (isLocale(saved)) {
      setLocaleState(saved);
      return;
    }
    const telegramLocale = localeFromTelegram(getTelegramWebApp()?.initDataUnsafe?.user?.language_code);
    setLocaleState(telegramLocale);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    window.localStorage.setItem(localeStorageKey, locale);
  }, [locale]);

  const value = useMemo<I18nContextValue>(() => ({
    locale,
    dictionary: dictionaries[locale] ?? dictionaries[defaultLocale],
    setLocale: setLocaleState
  }), [locale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used inside I18nProvider");
  return value;
}

export type { Dictionary };
