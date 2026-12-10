import {
  AdminApplicationsList,
  type AdminApplicationListItem,
} from "@/components/applications/AdminApplicationsList";
import {
  ApplicationsList,
  type BeneficiaryListItem,
} from "@/components/applications/ApplicationsList";
import type { AidTypeFilterOption } from "@/components/applications/BeneficiaryFilterBar";
import {
  APPLICATIONS_PAGE_SIZE,
  applyBeneficiaryFilters,
  parseBeneficiaryFilters,
  type FilterTeamOption,
} from "@/lib/applications/filters";
import {
  buildAidTypeLabelMap,
  getAidTypeDisplayName,
  loadAidTypes,
  loadDivisions,
  loadEnteredByScopeIds,
  loadUnits,
  resolveAidTypeLabel,
} from "@/lib/applications/lookups";
import { getCurrentUserProfile } from "@/lib/auth/session";
import { getServerLocale } from "@/lib/i18n/server";
import { timeAsync } from "@/lib/perf/timing";
import { createClient } from "@/lib/supabase/server";
import type {
  Beneficiary,
  District,
  Division,
  Profile,
  Unit,
} from "@/types/database";

const LIST_BENEFICIARY_SELECT =
  "id, full_name, phone, place, aid_type, division_id, unit_id, photo_path, status, review_note, id_number, district_id, team_leader_id, created_by, created_at";

export default async function ApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  return timeAsync("page.applications.total", async () => {
    const [auth, rawParams, locale] = await Promise.all([
      getCurrentUserProfile(),
      searchParams,
      getServerLocale(),
    ]);
    const { profile } = auth;
    if (!profile) return null;

    const supabase = await createClient();
    const isSuperAdmin = profile.role === "super_admin";
    const isLeader = profile.role === "team_leader";

    const filters = parseBeneficiaryFilters(rawParams, {
      defaultStatus: isSuperAdmin ? "submitted" : "all",
    });

    const needsPreScope = filters.enteredBy !== "all";
    let preScopeIds: { adminIds: string[]; teamProfileIds: string[] } = {
      adminIds: [],
      teamProfileIds: [],
    };
    let preloadedLeaderTeamData: Profile[] | null = null;

    if (needsPreScope) {
      if (isLeader) {
        const res = await timeAsync("applications.teamMembers", async () =>
          await supabase
            .from("profiles")
            .select("id, full_name")
            .or(`id.eq.${profile.id},leader_id.eq.${profile.id}`)
            .order("full_name", { ascending: true })
        );
        preloadedLeaderTeamData = (res.data as unknown as Profile[]) ?? [];
        preScopeIds = {
          adminIds: [],
          teamProfileIds: preloadedLeaderTeamData.map((p) => String(p.id)),
        };
      } else {
        preScopeIds = await timeAsync("applications.scopeIds", () =>
          loadEnteredByScopeIds(supabase, String(profile.id), profile.role)
        );
      }
    }

    const from = (filters.page - 1) * APPLICATIONS_PAGE_SIZE;
    const to = from + APPLICATIONS_PAGE_SIZE - 1;

    const baseQuery = supabase
      .from("beneficiaries")
      .select(LIST_BENEFICIARY_SELECT, { count: "exact" });
    const filteredQuery = applyBeneficiaryFilters(
      baseQuery,
      filters,
      profile.role,
      preScopeIds
    ).range(from, to);

    const [
      districtsResult,
      applicationsResult,
      teamFilterSource,
      parallelScopeIds,
      divisionsList,
      unitsList,
      aidTypesMaster,
    ] = await Promise.all([
      isSuperAdmin
        ? timeAsync("applications.districts", async () =>
            await supabase
              .from("districts")
              .select("id, name, code")
              .order("name", { ascending: true })
          )
        : Promise.resolve({ data: [] as District[] }),
      timeAsync("applications.beneficiaries", async () => await filteredQuery),
      isSuperAdmin
        ? timeAsync("applications.teamLeaders", async () =>
            await supabase
              .from("profiles")
              .select("id, full_name, team_code, district:districts(id, name, code)")
              .eq("role", "team_leader")
              .order("full_name", { ascending: true })
          )
        : isLeader && !preloadedLeaderTeamData
          ? timeAsync("applications.teamMembers", async () =>
              await supabase
                .from("profiles")
                .select("id, full_name")
                .or(`id.eq.${profile.id},leader_id.eq.${profile.id}`)
                .order("full_name", { ascending: true })
            )
          : Promise.resolve({
              data: preloadedLeaderTeamData ?? ([] as Profile[]),
            }),
      isSuperAdmin && !needsPreScope
        ? timeAsync("applications.scopeIds", () =>
            loadEnteredByScopeIds(supabase, String(profile.id), profile.role)
          )
        : Promise.resolve(preScopeIds),
      timeAsync("applications.divisions", () => loadDivisions(supabase)),
      timeAsync("applications.units", () => loadUnits(supabase)),
      timeAsync("applications.aidTypesMaster", () =>
        loadAidTypes(supabase, { activeOnly: false })
      ),
    ]);

    const scopeIds = parallelScopeIds;

  const districts = ((districtsResult.data as District[]) ?? []).map((d) => ({
    ...d,
    id: Number(d.id),
  }));
  const districtMap = new Map<number, District>(
    districts.map((d) => [Number(d.id), d])
  );
  const divisionMap = new Map<number, Division>(
    divisionsList.map((d) => [Number(d.id), d])
  );
  const unitMap = new Map<number, Unit>(
    unitsList.map((u) => [Number(u.id), u])
  );

  const aidLabelMap = buildAidTypeLabelMap(aidTypesMaster, locale);
  const aidOptionByLower = new Map<string, AidTypeFilterOption>();
  for (const item of aidTypesMaster) {
    const key = item.name.trim().toLowerCase();
    if (!key) continue;
    aidOptionByLower.set(key, {
      value: item.name,
      label: getAidTypeDisplayName(item, locale),
    });
  }
  if (filters.aidType !== "all") {
    const activeVal = filters.aidType.trim();
    const activeKey = activeVal.toLowerCase();
    if (activeKey && !aidOptionByLower.has(activeKey)) {
      aidOptionByLower.set(activeKey, { value: activeVal, label: activeVal });
    }
  }
  const aidTypes: AidTypeFilterOption[] = Array.from(aidOptionByLower.values());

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
      ? timeAsync("applications.signedUrls", () =>
          supabase.storage
            .from("beneficiary-photos")
            .createSignedUrls(photoPaths, 3600)
        )
      : Promise.resolve({
          data: [] as { path: string | null; signedUrl: string }[],
        }),
    profileIds.length > 0 && (isSuperAdmin || isLeader)
      ? timeAsync("applications.relatedProfiles", async () =>
          await supabase
            .from("profiles")
            .select("id, full_name, team_code")
            .in("id", profileIds)
        )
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

  const adminIdSet = new Set(scopeIds.adminIds);

  if (isSuperAdmin) {
    const adminItems: AdminApplicationListItem[] = beneficiaries.map((item) => {
      const dist =
        item.district_id != null
          ? districtMap.get(Number(item.district_id)) ?? null
          : null;
      const division =
        item.division_id != null
          ? divisionMap.get(Number(item.division_id)) ?? null
          : null;
      const unit =
        item.unit_id != null ? unitMap.get(Number(item.unit_id)) ?? null : null;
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
        divisionName: division?.name ?? null,
        unitName: unit?.name ?? null,
        aidTypeLabel: resolveAidTypeLabel(item.aid_type, aidLabelMap),
        creatorName: creator?.full_name ?? null,
        teamCode: leader?.team_code ?? null,
        enteredByAdmin:
          Boolean(item.created_by) && adminIdSet.has(String(item.created_by)),
      };
    });

    return (
      <AdminApplicationsList
        userId={String(profile.id)}
        applications={adminItems}
        districts={districts}
        divisions={divisionsList}
        units={unitsList}
        teamOptions={teamOptions}
        aidTypes={aidTypes}
        totalCount={count}
        pageSize={APPLICATIONS_PAGE_SIZE}
        filters={filters}
      />
    );
  }

  const listItems: BeneficiaryListItem[] = beneficiaries.map((item) => {
    const division =
      item.division_id != null
        ? divisionMap.get(Number(item.division_id)) ?? null
        : null;
    const unit =
      item.unit_id != null ? unitMap.get(Number(item.unit_id)) ?? null : null;
    return {
      ...item,
      signedPhotoUrl: item.photo_path
        ? signedUrlMap.get(item.photo_path) ?? null
        : null,
      divisionName: division?.name ?? null,
      unitName: unit?.name ?? null,
      aidTypeLabel: resolveAidTypeLabel(item.aid_type, aidLabelMap),
      creatorName: item.created_by
        ? profileMap.get(String(item.created_by))?.full_name ?? null
        : null,
    };
  });

    return (
      <ApplicationsList
        userId={String(profile.id)}
        applications={listItems}
        role={profile.role}
        fixedDistrictId={profile.district_id ?? null}
        divisions={divisionsList}
        units={unitsList}
        teamOptions={teamOptions}
        aidTypes={aidTypes}
        totalCount={count}
        pageSize={APPLICATIONS_PAGE_SIZE}
        filters={filters}
      />
    );
  });
}
