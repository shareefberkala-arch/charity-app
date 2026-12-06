import {
  AdminApplicationsList,
  type AdminApplicationListItem,
} from "@/components/applications/AdminApplicationsList";
import {
  ApplicationsList,
  type BeneficiaryListItem,
} from "@/components/applications/ApplicationsList";
import {
  APPLICATIONS_PAGE_SIZE,
  applyBeneficiaryFilters,
  parseBeneficiaryFilters,
  type FilterTeamOption,
} from "@/lib/applications/filters";
import { getCurrentUserProfile } from "@/lib/auth/session";
import { getServerTranslations } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import type { Beneficiary, District, Profile } from "@/types/database";

const LIST_BENEFICIARY_SELECT =
  "id, full_name, phone, place, aid_type, photo_path, status, review_note, id_number, district_id, team_leader_id, created_by, created_at";

export default async function ApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const [auth, rawParams, { t }] = await Promise.all([
    getCurrentUserProfile(),
    searchParams,
    getServerTranslations(),
  ]);
  const { profile } = auth;
  if (!profile) return null;

  const supabase = await createClient();
  const isSuperAdmin = profile.role === "super_admin";
  const isLeader = profile.role === "team_leader";

  const filters = parseBeneficiaryFilters(rawParams, {
    defaultStatus: isSuperAdmin ? "submitted" : "all",
  });

  const from = (filters.page - 1) * APPLICATIONS_PAGE_SIZE;
  const to = from + APPLICATIONS_PAGE_SIZE - 1;

  const baseQuery = supabase
    .from("beneficiaries")
    .select(LIST_BENEFICIARY_SELECT, { count: "exact" });
  const filteredQuery = applyBeneficiaryFilters(
    baseQuery,
    filters,
    profile.role
  ).range(from, to);

  const [districtsResult, applicationsResult, teamFilterSource, aidTypesRes] =
    await Promise.all([
      isSuperAdmin
        ? supabase
            .from("districts")
            .select("id, name, code")
            .order("name", { ascending: true })
        : Promise.resolve({ data: [] as District[] }),
      filteredQuery,
      isSuperAdmin
        ? supabase
            .from("profiles")
            .select(
              "id, full_name, team_code, district:districts(id, name, code)"
            )
            .eq("role", "team_leader")
            .order("full_name", { ascending: true })
        : isLeader
          ? supabase
              .from("profiles")
              .select("id, full_name")
              .or(`id.eq.${profile.id},leader_id.eq.${profile.id}`)
              .order("full_name", { ascending: true })
          : Promise.resolve({ data: [] as Profile[] }),
      supabase.from("beneficiaries").select("aid_type").limit(1000),
    ]);

  const districts = (districtsResult.data as District[]) ?? [];
  const districtMap = new Map<number, District>(
    districts.map((d) => [Number(d.id), d])
  );

  const aidTypesSet = new Set<string>(t.applications.aidTypePresets);
  for (const row of aidTypesRes.data ?? []) {
    const val = String(row.aid_type ?? "").trim();
    if (val) aidTypesSet.add(val);
  }
  const aidTypes = Array.from(aidTypesSet).sort((a, b) => a.localeCompare(b));

  const teamOptions: FilterTeamOption[] = (
    (teamFilterSource.data as unknown as Profile[]) ?? []
  ).map((p) => {
    if (isSuperAdmin) {
      const distCode = p.district?.code ? String(p.district.code) : "";
      const teamCode = p.team_code ? String(p.team_code) : "";
      const suffix = [distCode, teamCode].filter(Boolean).join(" - ");
      return {
        id: String(p.id),
        label: suffix ? `${p.full_name} (${suffix})` : String(p.full_name),
      };
    }
    return {
      id: String(p.id),
      label: String(p.full_name),
    };
  });

  const beneficiaries = (applicationsResult.data as Beneficiary[]) ?? [];
  const count = applicationsResult.count ?? 0;

  const photoPaths = Array.from(
    new Set(
      beneficiaries
        .map((b) => b.photo_path)
        .filter((p): p is string => Boolean(p))
    )
  );

  const profileIds = Array.from(
    new Set(
      beneficiaries
        .flatMap((b) =>
          isSuperAdmin ? [b.created_by, b.team_leader_id] : [b.created_by]
        )
        .filter((id): id is string => Boolean(id))
        .map((id) => String(id))
    )
  );

  const [signedUrlsResult, relatedProfilesResult] = await Promise.all([
    photoPaths.length > 0
      ? supabase.storage
          .from("beneficiary-photos")
          .createSignedUrls(photoPaths, 3600)
      : Promise.resolve({
          data: [] as { path: string | null; signedUrl: string }[],
        }),
    profileIds.length > 0 && (isSuperAdmin || isLeader)
      ? supabase
          .from("profiles")
          .select("id, full_name, team_code")
          .in("id", profileIds)
      : Promise.resolve({
          data: [] as {
            id: string;
            full_name: string;
            team_code: string | null;
          }[],
        }),
  ]);

  const signedUrlMap = new Map<string, string>();
  for (const entry of signedUrlsResult.data ?? []) {
    if (entry.path && entry.signedUrl) {
      signedUrlMap.set(entry.path, entry.signedUrl);
    }
  }

  const profileMap = new Map<
    string,
    { full_name: string; team_code: string | null }
  >();
  for (const p of relatedProfilesResult.data ?? []) {
    profileMap.set(String(p.id), {
      full_name: String(p.full_name ?? ""),
      team_code: p.team_code ? String(p.team_code) : null,
    });
  }

  if (isSuperAdmin) {
    const adminItems: AdminApplicationListItem[] = beneficiaries.map((item) => {
      const dist =
        item.district_id != null
          ? districtMap.get(Number(item.district_id)) ?? null
          : null;
      const creator = item.created_by
        ? profileMap.get(String(item.created_by)) ?? null
        : null;
      const leader = item.team_leader_id
        ? profileMap.get(String(item.team_leader_id)) ?? null
        : null;

      return {
        ...item,
        signedPhotoUrl: item.photo_path
          ? signedUrlMap.get(item.photo_path) ?? null
          : null,
        districtName: dist?.name ?? null,
        districtCode: dist?.code ?? null,
        creatorName: creator?.full_name ?? null,
        teamCode: leader?.team_code ?? null,
        enteredByAdmin:
          Boolean(item.created_by) &&
          String(item.created_by) === String(profile.id),
      };
    });

    return (
      <AdminApplicationsList
        applications={adminItems}
        districts={districts}
        teamOptions={teamOptions}
        aidTypes={aidTypes}
        totalCount={count}
        pageSize={APPLICATIONS_PAGE_SIZE}
        filters={filters}
      />
    );
  }

  const listItems: BeneficiaryListItem[] = beneficiaries.map((item) => ({
    ...item,
    signedPhotoUrl: item.photo_path
      ? signedUrlMap.get(item.photo_path) ?? null
      : null,
    creatorName: item.created_by
      ? profileMap.get(String(item.created_by))?.full_name ?? null
      : null,
  }));

  return (
    <ApplicationsList
      applications={listItems}
      role={profile.role}
      teamOptions={teamOptions}
      aidTypes={aidTypes}
      totalCount={count}
      pageSize={APPLICATIONS_PAGE_SIZE}
      filters={filters}
    />
  );
}
