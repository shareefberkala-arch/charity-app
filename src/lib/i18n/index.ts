import { en, type Translations } from "./en";
import { kn } from "./kn";
import { ml } from "./ml";

export type { Translations } from "./en";

export type Locale = "en" | "ml" | "kn";

export const SUPPORTED_LOCALES: readonly Locale[] = ["en", "ml", "kn"];
export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE_NAME = "charity_care_lang";

const INTL_LOCALE_MAP: Record<Locale, string> = {
  en: "en-IN-u-nu-latn",
  ml: "ml-IN-u-nu-latn",
  kn: "kn-IN-u-nu-latn",
};

function mergeWithFallback<T extends Record<string, unknown>>(
  override: Partial<T> | undefined,
  fallback: T
): T {
  if (!override) return fallback;

  const result: Record<string, unknown> = {};
  for (const key of Object.keys(fallback)) {
    const fbVal = fallback[key];
    const ovVal = (override as Record<string, unknown>)[key];

    if (ovVal === undefined || ovVal === null || ovVal === "") {
      result[key] = fbVal;
    } else if (Array.isArray(fbVal)) {
      result[key] =
        Array.isArray(ovVal) && ovVal.length > 0 ? ovVal : fbVal;
    } else if (typeof fbVal === "object" && fbVal !== null) {
      result[key] =
        typeof ovVal === "object" && ovVal !== null && !Array.isArray(ovVal)
          ? mergeWithFallback(
              ovVal as Record<string, unknown>,
              fbVal as Record<string, unknown>
            )
          : fbVal;
    } else {
      result[key] = ovVal;
    }
  }
  return result as T;
}

const DICTIONARIES: Record<Locale, Translations> = {
  en,
  ml: mergeWithFallback<Translations>(ml, en),
  kn: mergeWithFallback<Translations>(kn, en),
};

export function normalizeLocale(value: unknown): Locale {
  if (typeof value === "string") {
    const cleaned = value.trim().toLowerCase();
    if (cleaned === "ml") return "ml";
    if (cleaned === "kn") return "kn";
    if (cleaned === "en") return "en";
  }
  return DEFAULT_LOCALE;
}

export function getTranslations(locale: Locale | string | undefined): Translations {
  return DICTIONARIES[normalizeLocale(locale)];
}

export function getIntlLocale(locale: Locale | string | undefined): string {
  return INTL_LOCALE_MAP[normalizeLocale(locale)];
}

export function formatDate(
  value: string | Date | null | undefined,
  locale: Locale,
  options?: Intl.DateTimeFormatOptions
): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return typeof value === "string" ? value : "—";
  }
  return new Intl.DateTimeFormat(getIntlLocale(locale), options).format(date);
}

export function formatDateTime(
  value: string | Date | null | undefined,
  locale: Locale
): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return typeof value === "string" ? value : "—";
  }
  return new Intl.DateTimeFormat(getIntlLocale(locale), {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

export function formatNumber(
  value: number | string | null | undefined,
  locale: Locale,
  options?: Intl.NumberFormatOptions
): string {
  if (value === null || value === undefined || value === "") return "—";
  const num = typeof value === "number" ? value : Number(value);
  if (Number.isNaN(num)) {
    return typeof value === "string" ? value : "—";
  }
  return new Intl.NumberFormat(getIntlLocale(locale), options).format(num);
}

export function formatCurrencyAmount(
  value: number | string | null | undefined,
  locale: Locale
): string {
  return formatNumber(value, locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function translateNotificationText(
  text: string | null | undefined,
  dict: Translations
): string {
  if (!text) return "";
  const trimmed = text.trim();

  const newAppMatch = /^New application:\s*(.+)$/i.exec(trimmed);
  if (newAppMatch) {
    return `${dict.notifications.patterns.newApplicationPrefix} ${newAppMatch[1].trim()}`;
  }

  const statusMatch = /^Application\s+(approved|rejected|returned)\s*:\s*(.+)$/i.exec(
    trimmed
  );
  if (statusMatch) {
    const status = statusMatch[1].toLowerCase();
    const target = statusMatch[2].trim();
    if (status === "approved") {
      return `${dict.notifications.patterns.statusApproved} ${target}`;
    }
    if (status === "rejected") {
      return `${dict.notifications.patterns.statusRejected} ${target}`;
    }
    if (status === "returned") {
      return `${dict.notifications.patterns.statusReturned} ${target}`;
    }
  }

  return text;
}
