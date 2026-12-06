import type { SupabaseClient } from "@supabase/supabase-js";
import type { CardRenderData } from "@/components/id-cards/IdCardFace";
import { buildVerifyUrl, generateQrSvg } from "@/lib/cards/qr";
import { formatDate, type Locale } from "@/lib/i18n";
import { getServerTranslations } from "@/lib/i18n/server";
import type { Beneficiary, District } from "@/types/database";

function formatIssueDate(beneficiary: Beneficiary, locale: Locale): string {
  const raw =
    beneficiary.approved_at ??
    beneficiary.updated_at ??
    beneficiary.created_at ??
    null;
  if (!raw) return "—";
  return formatDate(raw, locale);
}

export async function buildCardRenderList(
  supabase: SupabaseClient,
  beneficiaries: Beneficiary[]
): Promise<CardRenderData[]> {
  if (beneficiaries.length === 0) return [];

  const { locale, t } = await getServerTranslations();

  const districtIds = Array.from(
    new Set(
      beneficiaries
        .map((b) => (b.district_id != null ? Number(b.district_id) : null))
        .filter(
          (id): id is number =>
            id !== null && Number.isInteger(id) && id > 0
        )
    )
  );

  const leaderIds = Array.from(
    new Set(
      beneficiaries
        .map((b) => b.team_leader_id)
        .filter((id): id is string => Boolean(id))
        .map((id) => String(id))
    )
  );

  const photoPaths = Array.from(
    new Set(
      beneficiaries
        .map((b) => b.photo_path)
        .filter((p): p is string => Boolean(p))
    )
  );

  const [districtsRes, leadersRes, signedUrlsRes, qrSvgs] = await Promise.all([
    districtIds.length > 0
      ? supabase
          .from("districts")
          .select("id, name, code")
          .in("id", districtIds)
      : Promise.resolve({ data: [] as District[] }),
    leaderIds.length > 0
      ? supabase
          .from("profiles")
          .select("id, team_code")
          .in("id", leaderIds)
      : Promise.resolve({
          data: [] as { id: string; team_code: string | null }[],
        }),
    photoPaths.length > 0
      ? supabase.storage
          .from("beneficiary-photos")
          .createSignedUrls(photoPaths, 3600)
      : Promise.resolve({
          data: [] as { path: string | null; signedUrl: string }[],
        }),
    Promise.all(
      beneficiaries.map((b) =>
        b.verify_token
          ? generateQrSvg(buildVerifyUrl(String(b.verify_token)))
          : Promise.resolve("")
      )
    ),
  ]);

  const districtMap = new Map<number, District>(
    ((districtsRes.data as District[]) ?? []).map((d) => [Number(d.id), d])
  );

  const teamCodeMap = new Map<string, string | null>(
    (leadersRes.data ?? []).map((l) => [
      String(l.id),
      l.team_code ? String(l.team_code) : null,
    ])
  );

  const signedUrlMap = new Map<string, string>();
  for (const entry of signedUrlsRes.data ?? []) {
    if (entry.path && entry.signedUrl) {
      signedUrlMap.set(entry.path, entry.signedUrl);
    }
  }

  return beneficiaries.map((b, index) => {
    const dist =
      b.district_id != null
        ? districtMap.get(Number(b.district_id)) ?? null
        : null;
    const teamCode = b.team_leader_id
      ? teamCodeMap.get(String(b.team_leader_id)) ?? null
      : null;

    return {
      id: String(b.id),
      idNumber: b.id_number ? String(b.id_number) : "—",
      fullName: String(b.full_name ?? ""),
      districtLabel: dist
        ? `${dist.name} (${dist.code})`
        : t.dashboard.notAssigned,
      teamCode,
      issueDate: formatIssueDate(b, locale),
      signedPhotoUrl: b.photo_path
        ? signedUrlMap.get(b.photo_path) ?? null
        : null,
      qrSvg: qrSvgs[index] ?? "",
    };
  });
}
