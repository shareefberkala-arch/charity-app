"use client";

import { RotateCcw, AlertTriangle } from "lucide-react";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { OrgLogo } from "@/components/common/OrgLogo";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { useI18n } from "@/components/i18n/I18nProvider";
import { getOrganizationName } from "@/config/organization";

export function TemporaryErrorScreen() {
  const { locale, t } = useI18n();
  const orgName = getOrganizationName(locale);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-3 py-6 sm:px-4 sm:py-8">
      <div className="mb-4 flex w-full max-w-md justify-end">
        <LanguageSwitcher />
      </div>

      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-8">
        <div className="mb-4 flex items-center justify-center gap-2.5">
          <OrgLogo sizeClass="h-10 w-10" roundedClass="rounded-xl" />
          <span className="text-base font-bold text-slate-900">{orgName}</span>
        </div>

        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
          <AlertTriangle className="h-6 w-6" />
        </div>

        <h1 className="text-xl font-bold text-slate-900">
          {t.activation.temporaryTitle}
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          {t.activation.temporaryBody}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white transition hover:bg-emerald-700"
          >
            <RotateCcw className="h-4 w-4" />
            {t.activation.retryButton}
          </button>
          <SignOutButton />
        </div>
      </div>
    </main>
  );
}
