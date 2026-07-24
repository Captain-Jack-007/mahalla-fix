import { describe, expect, it } from "vitest";
import { defaultLocale, formatLocalizedDate, localeFromTelegram } from "../../lib/i18n/config";
import { dictionaries, dictionaryForLocale, translate } from "../../lib/i18n/dictionaries";
import { ticketSeverities, ticketStatuses } from "../../lib/tickets/categories";

describe("i18n", () => {
  it("uses Uzbek as the default locale", () => {
    expect(defaultLocale).toBe("uz");
    expect(dictionaryForLocale(undefined).home.primary).toBe("Muammo haqida xabar berish");
  });

  it("uses Telegram Russian locale as an initial suggestion", () => {
    expect(localeFromTelegram("ru")).toBe("ru");
    expect(localeFromTelegram("ru-RU")).toBe("ru");
    expect(localeFromTelegram("uz")).toBe("uz");
    expect(localeFromTelegram(undefined)).toBe("uz");
  });

  it("keeps Russian locale labels available", () => {
    expect(dictionaryForLocale("ru").home.primary).toBe("Сообщить о проблеме");
    expect(dictionaryForLocale("ru").reports.title).toBe("Мои обращения");
  });

  it("keeps Uzbek and Russian dictionaries structurally complete", () => {
    expect(flattenKeys(dictionaries.ru)).toEqual(flattenKeys(dictionaries.uz));
  });

  it("falls back to Uzbek for unsupported locale or missing key path", () => {
    expect(dictionaryForLocale("en").home.primary).toBe(dictionaries.uz.home.primary);
    expect(translate("home.primary", "ru")).toBe("Сообщить о проблеме");
    expect(translate("missing.key", "ru")).toBe("missing.key");
  });

  it("translates all status and severity labels without exposing internal codes", () => {
    for (const status of ticketStatuses) {
      expect(dictionaries.uz.status[status]).not.toBe(status);
      expect(dictionaries.ru.status[status]).not.toBe(status);
    }
    for (const severity of ticketSeverities) {
      expect(dictionaries.uz.severity[severity]).not.toBe(severity);
      expect(dictionaries.ru.severity[severity]).not.toBe(severity);
    }
  });

  it("formats dates by active locale", () => {
    const date = new Date("2026-07-25T12:00:00.000Z");
    expect(formatLocalizedDate(date, "uz")).toContain("2026");
    expect(formatLocalizedDate(date, "uz")).toMatch(/iyul/);
    expect(formatLocalizedDate(date, "ru")).toContain("2026");
    expect(formatLocalizedDate(date, "ru")).toMatch(/июля/);
  });
});

function flattenKeys(value: unknown, prefix = ""): string[] {
  if (!value || typeof value !== "object") return [prefix];
  return Object.keys(value as Record<string, unknown>).flatMap((key) => {
    const nextPrefix = prefix ? `${prefix}.${key}` : key;
    const child = (value as Record<string, unknown>)[key];
    return child && typeof child === "object" ? flattenKeys(child, nextPrefix) : [nextPrefix];
  }).sort();
}
