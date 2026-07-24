import { defaultLocale, isLocale, type Locale } from "./config";
import { ru } from "./ru";
import { uz, type TranslationDictionary } from "./uz";

export const dictionaries = { uz, ru } as const;
export type Dictionary = TranslationDictionary;

export function dictionaryForLocale(locale: string | null | undefined): Dictionary {
  return dictionaries[isLocale(locale) ? locale : defaultLocale];
}

export function translate(path: string, locale: Locale): string {
  const value = getByPath(dictionaries[locale], path) ?? getByPath(dictionaries[defaultLocale], path);
  return typeof value === "string" ? value : path;
}

function getByPath(source: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((current, part) => {
    if (current && typeof current === "object" && part in current) {
      return (current as Record<string, unknown>)[part];
    }
    return undefined;
  }, source);
}
