import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { getServerTranslations } from "@/lib/i18n/server";

export default async function NotFound() {
  const { t } = await getServerTranslations();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-8">
      <div className="mb-4 flex w-full max-w-md justify-end">
        <LanguageSwitcher />
      </div>
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-8">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
          <FileQuestion className="h-6 w-6" />
        </div>
        <p className="font-mono text-xs font-semibold text-emerald-700">404</p>
        <h1 className="mt-1 text-xl font-bold text-slate-900">
          {t.errors.notFoundTitle}
        </h1>
        <p className="mt-2 text-sm text-slate-600">{t.errors.notFoundBody}</p>
        <Link
          href="/dashboard"
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white transition hover:bg-emerald-700"
        >
          {t.errors.backHome}
        </Link>
      </div>
    </main>
  );
}
