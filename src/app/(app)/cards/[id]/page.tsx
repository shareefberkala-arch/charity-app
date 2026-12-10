import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { SingleCardPrintView } from "@/components/id-cards/SingleCardPrintView";
import { requireRole } from "@/lib/auth/session";
import { buildCardRenderList } from "@/lib/cards/loadCards";
import { getServerTranslations } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import type { Beneficiary } from "@/types/database";

const CARD_BENEFICIARY_SELECT =
  "id, status, verify_token, card_status, card_valid_until, id_number, full_name, district_id, division_id, unit_id, team_leader_id, photo_path, approved_at, updated_at, created_at";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function SingleIdCardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  noStore();

  const [profile, { id }, { t }] = await Promise.all([
    requireRole(["super_admin", "team_leader"]),
    params,
    getServerTranslations(),
  ]);

  const supabase = await createClient();
  const { data } = await supabase
    .from("beneficiaries")
    .select(CARD_BENEFICIARY_SELECT)
    .eq("id", String(id))
    .maybeSingle();

  if (!data) {
    notFound();
  }

  const beneficiary = data as Beneficiary;
  const backHref =
    profile.role === "super_admin"
      ? "/id-cards"
      : `/applications/${beneficiary.id}`;

  if (beneficiary.status !== "approved") {
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <Link
            href={`/applications/${beneficiary.id}`}
            aria-label={t.idCards.backToApplication}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
            {t.idCards.cardTitle}
          </h1>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-950">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="space-y-2 text-sm">
              <p className="font-semibold">{t.idCards.notApprovedTitle}</p>
              <p>{t.idCards.notApprovedBody}</p>
            </div>
          </div>

          <Link
            href={`/applications/${beneficiary.id}`}
            className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white transition hover:bg-amber-700"
          >
            {t.idCards.backToApplication}
          </Link>
        </div>
      </div>
    );
  }

  if (!beneficiary.verify_token) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
        {t.idCards.missingVerifyToken}
      </div>
    );
  }

  const [card] = await buildCardRenderList(supabase, [beneficiary]);
  if (!card) {
    notFound();
  }

  return <SingleCardPrintView card={card} backHref={backHref} />;
}
