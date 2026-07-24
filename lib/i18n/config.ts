export const locales = ["uz", "ru"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "uz";
export const localeStorageKey = "mahalla.locale";

export function isLocale(value: string | null | undefined): value is Locale {
  return value === "uz" || value === "ru";
}

export function localeFromTelegram(languageCode: string | null | undefined): Locale {
  return languageCode?.toLowerCase().startsWith("ru") ? "ru" : defaultLocale;
}

export function formatLocalizedDate(value: string | Date, locale: Locale): string {
  const date = typeof value === "string" ? new Date(value) : value;
  const formatted = new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "uz-UZ", {
    day: "numeric",
    month: "long",
    year: "numeric"
  }).format(date);
  return locale === "uz" && looksLikeNumericUzbekMonth(formatted) ? formatUzbekDate(date) : formatted;
}

export function formatLocalizedDateTime(value: string | Date, locale: Locale): string {
  const date = typeof value === "string" ? new Date(value) : value;
  const formatted = new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "uz-UZ", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
  if (locale !== "uz" || !looksLikeNumericUzbekMonth(formatted)) return formatted;
  return `${formatUzbekDate(date)} ${date.toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" })}`;
}

const uzbekMonths = [
  "yanvar",
  "fevral",
  "mart",
  "aprel",
  "may",
  "iyun",
  "iyul",
  "avgust",
  "sentabr",
  "oktabr",
  "noyabr",
  "dekabr"
] as const;

function looksLikeNumericUzbekMonth(value: string): boolean {
  return /\bM\d{1,2}\b/.test(value) || /^\d{4}\s+\d{1,2}\s+\d{1,2}/.test(value);
}

function formatUzbekDate(date: Date): string {
  return `${date.getDate()}-${uzbekMonths[date.getMonth()]}, ${date.getFullYear()}`;
}
