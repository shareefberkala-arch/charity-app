import {
  ApplicationsList,
  type BeneficiaryListItem,
} from "@/components/applications/ApplicationsList";
import { getCurrentUserProfile } from "@/lib/auth/session";
import { t } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import type { Beneficiary } from "@/types/database";

export default async function ApplicationsPage() {
  const { profile } = await getCurrentUserProfile();
  if (!profile) return null;

  if (profile.role === "super_admin") {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <span className="inline-block rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
          {t.placeholders.comingSoonBadge}
        </span>
        <h1 className="mt-3 text-xl font-bold text-slate-900">
          {t.placeholders.applicationsTitle}
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          {t.placeholders.applicationsDesc}
        </p>
      </div>
    );
  }

  const isLeader = profile.role === "team_leader";
  const supabase = await createClient();

  const { data: rows } = await supabase
    .from("beneficiaries")
    .select("*")
    .order("created_at", { ascending: false });

  const beneficiaries = (rows as Beneficiary[]) ?? [];

  const photoPaths = Array.from(
    new Set(
      beneficiaries
        .map((b) => b.photo_path)
        .filter((p): p is string => Boolean(p))
    )
  );

  const signedUrlMap = new Map<string, string>();
  if (photoPaths.length > 0) {
    const { data: signedUrls } = await supabase.storage
      .from("beneficiary-photos")
      .createSignedUrls(photoPaths, 3600);

    for (const entry of signedUrls ?? []) {
      if (entry.path && entry.signedUrl) {
        signedUrlMap.set(entry.path, entry.signedUrl);
      }
    }
  }

  const creatorNameMap = new Map<string, string>();
  if (isLeader && beneficiaries.length > 0) {
    const creatorIds = Array.from(
      new Set(
        beneficiaries
          .map((b) => b.created_by)
          .filter((id): id is string => Boolean(id))
      )
    );

    if (creatorIds.length > 0) {
      const { data: creators } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", creatorIds);

      for (const creator of creators ?? []) {
        creatorNameMap.set(String(creator.id), String(creator.full_name));
      }
    }
  }

  const listItems: BeneficiaryListItem[] = beneficiaries.map((item) => ({
    ...item,
    signedPhotoUrl: item.photo_path
      ? signedUrlMap.get(item.photo_path) ?? null
      : null,
    creatorName: item.created_by
      ? creatorNameMap.get(String(item.created_by)) ?? null
      : null,
  }));

  return <ApplicationsList applications={listItems} isLeader={isLeader} />;
}
