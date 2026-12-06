"use client";

import { RotateCcw, WifiOff } from "lucide-react";
import { OrgLogo } from "@/components/common/OrgLogo";
import { useI18n } from "@/components/i18n/I18nProvider";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { getOrganizationName } from "@/config/organization";

export default function OfflinePage() {
  const { locale, t } = useI18n();
  const orgName = getOrganizationName(locale);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-8">
      <div className="mb-4 flex w-full max-w-md justify-end">
        <LanguageSwitcher />
      </div>
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-8">
        <div className="mb-4 flex items-center justify-center gap-2.5">
          <OrgLogo
            sizeClass="h-10 w-10"
            iconClass="h-5 w-5"
            roundedClass="rounded-xl"
          />
          <span className="text-base font-bold text-slate-900">{orgName}</span>
        </div>

        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
          <WifiOff className="h-6 w-6" />
        </div>

        <h1 className="text-xl font-bold text-slate-900">
          {t.offline.offlinePageTitle}
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          {t.offline.offlinePageBody}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white transition hover:bg-emerald-700"
          >
            <RotateCcw className="h-4 w-4" />
            {t.offline.offlinePageRetry}
          </button>
          <button
            type="button"
            onClick={() => window.history.back()}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            {t.offline.offlinePageBack}
          </button>
        </div>
      </div>
    </main>
  );
}
