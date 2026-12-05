import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CreditCard, Printer, User } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import type { Beneficiary, District } from "@/types/database";

export default async function IdCardPlaceholderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [, { id }] = await Promise.all([
    requireRole(["super_admin"]),
    params,
  ]);

  const supabase = await createClient();
  const { data } = await supabase
    .from("beneficiaries")
    .select("*")
    .eq("id", String(id))
    .eq("status", "approved")
    .maybeSingle();

  if (!data) {
    notFound();
  }

  const beneficiary = data as Beneficiary;

  const districtIdNum =
    beneficiary.district_id != null ? Number(beneficiary.district_id) : null;
  const validDistrictId =
    districtIdNum != null &&
    Number.isInteger(districtIdNum) &&
    districtIdNum > 0
      ? districtIdNum
      : null;

  const [districtResult, signedPhotoResult] = await Promise.all([
    validDistrictId
      ? supabase
          .from("districts")
          .select("id, name, code")
          .eq("id", validDistrictId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    beneficiary.photo_path
      ? supabase.storage
          .from("beneficiary-photos")
          .createSignedUrl(beneficiary.photo_path, 3600)
      : Promise.resolve({ data: null }),
  ]);

  const district = (districtResult.data as District | null) ?? null;
  const signedPhotoUrl = signedPhotoResult.data?.signedUrl ?? null;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Link
          href="/id-cards"
          aria-label={t.idCards.backToCards}
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
            {t.idCards.cardPlaceholderTitle}
          </h1>
          <p className="text-xs text-slate-500">
            {beneficiary.id_number || "—"}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <span className="inline-block rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
          {t.placeholders.comingSoonBadge}
        </span>

        <div className="mt-4 flex flex-col gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5 sm:flex-row sm:items-center">
          <div className="flex h-24 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white">
            {signedPhotoUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={signedPhotoUrl}
                alt={beneficiary.full_name}
                className="h-full w-full object-cover"
              />
            ) : (
              <User className="h-8 w-8 text-slate-300" />
            )}
          </div>

          <div className="space-y-1">
            <p className="font-mono text-base font-bold text-emerald-900">
              {beneficiary.id_number || "—"}
            </p>
            <p className="text-lg font-bold text-slate-900">
              {beneficiary.full_name}
            </p>
            <p className="text-sm text-slate-600">
              {district
                ? `${district.name} (${district.code})`
                : t.dashboard.notAssigned}
            </p>
            <p className="text-xs font-medium text-emerald-700">
              {beneficiary.aid_type}
            </p>
          </div>
        </div>

        <p className="mt-4 text-sm text-slate-600">
          {t.idCards.cardPlaceholderDesc}
        </p>

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            disabled
            className="inline-flex min-h-11 cursor-not-allowed items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 text-sm font-semibold text-slate-500"
          >
            <Printer className="h-4 w-4" />
            {t.idCards.printButton}
          </button>
          <Link
            href={`/applications/${beneficiary.id}`}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <CreditCard className="h-4 w-4" />
            {t.applications.detailTitle}
          </Link>
        </div>
      </div>
    </div>
  );
}
