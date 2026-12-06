"use client";

import { SUPPORTED_LOCALES, type Locale } from "@/lib/i18n";
import { useI18n } from "@/components/i18n/I18nProvider";

export function LanguageSwitcher({
  variant = "buttons",
  className = "",
}: {
  variant?: "buttons" | "compact";
  className?: string;
}) {
  const { locale, t, setLocale } = useI18n();

  if (variant === "compact") {
    return (
      <label className={`inline-flex items-center ${className}`}>
        <span className="sr-only">{t.language.label}</span>
        <select
          aria-label={t.language.label}
          value={locale}
          onChange={(e) => setLocale(e.target.value as Locale)}
          className="min-h-9 max-w-[76px] rounded-lg border border-slate-200 bg-white px-1.5 py-1 text-xs font-medium text-slate-700 shadow-xs outline-none focus:border-emerald-500 sm:max-w-none sm:px-2"
        >
          {SUPPORTED_LOCALES.map((code) => (
            <option key={code} value={code}>
              {t.language[code]}
            </option>
          ))}
        </select>
      </label>
    );
  }

  return (
    <div
      role="group"
      aria-label={t.language.label}
      className={`inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 ${className}`}
    >
      {SUPPORTED_LOCALES.map((code) => {
        const active = locale === code;
        return (
          <button
            key={code}
            type="button"
            onClick={() => setLocale(code)}
            aria-pressed={active}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition whitespace-nowrap ${
              active
                ? "bg-white text-emerald-700 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {t.language[code]}
          </button>
        );
      })}
    </div>
  );
}
