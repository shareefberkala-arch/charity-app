import type { Metadata } from "next";
import { unstable_noStore as noStore } from "next/cache";
import { CheckCircle2, ShieldCheck, XCircle } from "lucide-react";
import { OrgBannerBand } from "@/components/common/OrgBanner";
import { OrgLogo } from "@/components/common/OrgLogo";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { getOrganizationName } from "@/config/organization";
import { getCardEffectiveState } from "@/lib/cards/lifecycle";
import { formatDate } from "@/lib/i18n";
import { getServerTranslations } from "@/lib/i18n/server";
import { createAnonClient } from "@/lib/supabase/anon";
import type { VerifyIdCardResult } from "@/types/database";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getServerTranslations();
  return {
    title: `${t.verify.pageTitle} · ${getOrganizationName(locale)}`,
    robots: {
      index: false,
      follow: false,
      nocache: true,
    },
  };
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function VerifyIdCardPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  noStore();

  const [{ token }, { locale, t }] = await Promise.all([
    params,
    getServerTranslations(),
  ]);
  const cleanToken = String(token ?? "").trim();

  let verified: VerifyIdCardResult | null = null;

  if (UUID_REGEX.test(cleanToken)) {
    const supabase = createAnonClient();
    const { data, error } = await supabase.rpc("verify_id_card", {
      p_token: cleanToken,
    });

    const record = Array.isArray(data) ? data[0] : data;
    if (
      !error &&
      record &&
      String(record.status ?? "").toLowerCase() === "approved"
    ) {
      verified = record as VerifyIdCardResult;
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-3 py-6 sm:px-4 sm:py-8">
      <div className="mb-4 flex w-full max-w-md justify-end">
        <LanguageSwitcher />
      </div>
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="mb-5 flex items-center gap-3 border-b border-slate-100 pb-4">
          <OrgLogo sizeClass="h-10 w-10" iconClass="h-5 w-5" roundedClass="rounded-xl" />
          <div>
            <p className="text-base font-bold text-slate-900">
              {getOrganizationName(locale)}
            </p>
            <p className="text-xs text-slate-500">{t.verify.pageTitle}</p>
          </div>
        </div>

        {verified ? (() => {
          const validUntil = verified.valid_until
            ? String(verified.valid_until).trim()
            : null;
          const cardState = getCardEffectiveState(
            verified.card_status,
            validUntil
          );
          const isCancelled = cardState === "cancelled";
          const isExpired = cardState === "expired";

          return (
            <div className="space-y-4">
              {isCancelled ? (
                <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-950">
                  <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-600" />
                  <div>
                    <h1 className="text-lg font-bold text-red-900">
                      {t.verify.cancelledTitle}
                    </h1>
                    <p className="mt-0.5 text-xs text-red-800">
                      {t.verify.cancelledSubtitle}
                    </p>
                  </div>
                </div>
              ) : isExpired ? (
                <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-950">
                  <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-600" />
                  <div>
                    <h1 className="text-lg font-bold text-red-900">
                      {t.verify.expiredTitle}
                    </h1>
                    <p className="mt-0.5 text-xs text-red-800">
                      {t.verify.expiredSubtitle}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
                  <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
                  <div>
                    <h1 className="text-lg font-bold text-emerald-900">
                      {t.verify.validTitle}
                    </h1>
                    <p className="mt-0.5 text-xs text-emerald-800">
                      {t.verify.validSubtitle}
                    </p>
                  </div>
                </div>
              )}

              <dl className="space-y-3 rounded-2xl bg-slate-50 p-4">
                <div>
                  <dt className="text-xs font-medium text-slate-500">
                    {t.verify.nameLabel}
                  </dt>
                  <dd className="mt-0.5 text-base font-bold text-slate-900">
                    {verified.full_name || "—"}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs font-medium text-slate-500">
                    {t.verify.idNumberLabel}
                  </dt>
                  <dd className="mt-0.5 font-mono text-base font-bold text-emerald-800">
                    {verified.id_number || "—"}
                  </dd>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <dt className="text-xs font-medium text-slate-500">
                      {t.verify.districtLabel}
                    </dt>
                    <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                      {verified.district_name || "—"}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-xs font-medium text-slate-500">
                      {t.verify.approvedDateLabel}
                    </dt>
                    <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                      {formatDate(verified.approved_on, locale)}
                    </dd>
                  </div>
                </div>

                {validUntil && (
                  <div>
                    <dt className="text-xs font-medium text-slate-500">
                      {t.verify.validUntilLabel}
                    </dt>
                    <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                      {formatDate(validUntil, locale)}
                    </dd>
                  </div>
                )}
              </dl>

              <p className="flex items-center justify-center gap-1.5 text-xs text-slate-400">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                {getOrganizationName(locale)}
              </p>
            </div>
          );
        })() : (
          <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-950">
            <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-600" />
            <div>
              <h1 className="text-lg font-bold text-red-900">
                {t.verify.notFoundTitle}
              </h1>
              <p className="mt-1 text-sm text-red-800">
                {t.verify.notFoundBody}
              </p>
            </div>
          </div>
        )}
      </div>

      <footer className="mt-4 w-full max-w-md">
        <OrgBannerBand
          className="overflow-hidden rounded-2xl bg-[#072f21] px-3 py-2.5 shadow-sm sm:px-4"
          imgClassName="mx-auto max-h-14 w-full object-contain"
        />
      </footer>
    </main>
  );
}
