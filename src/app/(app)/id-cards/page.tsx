import type { AidTypeFilterOption } from "@/components/applications/BeneficiaryFilterBar";
import {
  ApprovedIdCardsList,
  type ApprovedCardListItem,
} from "@/components/id-cards/ApprovedIdCardsList";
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
import { requireRole } from "@/lib/auth/session";
import { normalizeCardStatus } from "@/lib/cards/lifecycle";
import { getServerTranslations } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import type {
  Beneficiary,
  District,
  Division,
  Profile,
  Unit,
} from "@/types/database";

export default async function ApprovedIdCardsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const [profile, rawParams, { locale, t }] = await Promise.all([
    requireRole(["super_admin"]),
    searchParams,
    getServerTranslations(),
  ]);

  const filters = parseBeneficiaryFilters(rawParams, {
    defaultStatus: "approved",
    fixedStatus: "approved",
  });

  const from = (filters.page - 1) * APPLICATIONS_PAGE_SIZE;
  const to = from + APPLICATIONS_PAGE_SIZE - 1;

  const supabase = await createClient();
  const scopeIds = await loadEnteredByScopeIds(
    supabase,
    String(profile.id),
    profile.role
  );

  const baseQuery = supabase
    .from("beneficiaries")
    .select("*", { count: "exact" });
  const filteredQuery = applyBeneficiaryFilters(
    baseQuery,
    filters,
    "super_admin",
    scopeIds
  ).range(from, to);

  const [
    districtsResult,
    approvedResult,
    leadersResult,
    aidTypesResult,
    divisionsList,
    unitsList,
    aidTypesMaster,
  ] = await Promise.all([
    supabase
      .from("districts")
      .select("id, name, code")
      .order("name", { ascending: true }),
    filteredQuery,
    supabase
      .from("profiles")
      .select("id, full_name, team_code, district:districts(id, name, code)")
      .eq("role", "team_leader")
      .order("full_name", { ascending: true }),
    supabase
      .from("beneficiaries")
      .select("aid_type")
      .eq("status", "approved")
      .limit(1000),
    loadDivisions(supabase),
    loadUnits(supabase),
    loadAidTypes(supabase, { activeOnly: false }),
  ]);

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

  const teamOptions: FilterTeamOption[] = (
    (leadersResult.data as unknown as Profile[]) ?? []
  ).map((p) => {
    const distCode = p.district?.code ? String(p.district.code) : "";
    const teamCode = p.team_code ? String(p.team_code) : "";
    const suffix = [distCode, teamCode].filter(Boolean).join(" - ");
    return {
      id: String(p.id),
      label: suffix ? `${p.full_name} (${suffix})` : String(p.full_name),
    };
  });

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
  for (const row of aidTypesResult.data ?? []) {
    const val = String(row.aid_type ?? "").trim();
    if (!val) continue;
    const key = val.toLowerCase();
    if (!aidOptionByLower.has(key)) {
      aidOptionByLower.set(key, { value: val, label: val });
    }
  }
  const aidTypes: AidTypeFilterOption[] = Array.from(aidOptionByLower.values());

  const approvedList = (approvedResult.data as Beneficiary[]) ?? [];
  const totalCount = approvedResult.count ?? 0;

  const items: ApprovedCardListItem[] = approvedList.map((row) => {
    const dist =
      row.district_id != null
        ? districtMap.get(Number(row.district_id)) ?? null
        : null;
    const division =
      row.division_id != null
        ? divisionMap.get(Number(row.division_id)) ?? null
        : null;
    const unit =
      row.unit_id != null ? unitMap.get(Number(row.unit_id)) ?? null : null;

    return {
      id: String(row.id),
      id_number: row.id_number ? String(row.id_number) : null,
      full_name: String(row.full_name ?? ""),
      phone: String(row.phone ?? ""),
      districtLabel: dist
        ? `${dist.name} (${dist.code})`
        : t.dashboard.notAssigned,
      divisionName: division?.name ?? null,
      unitName: unit?.name ?? null,
      aidTypeLabel: resolveAidTypeLabel(row.aid_type, aidLabelMap),
      approvalDate: row.approved_at ?? row.updated_at ?? row.created_at ?? null,
      cardStatus: normalizeCardStatus(row.card_status),
      cardValidUntil: row.card_valid_until ?? null,
    };
  });

  return (
    <ApprovedIdCardsList
      items={items}
      districts={districts}
      divisions={divisionsList}
      units={unitsList}
      teamOptions={teamOptions}
      aidTypes={aidTypes}
      totalCount={totalCount}
      pageSize={APPLICATIONS_PAGE_SIZE}
      filters={filters}
    />
  );
}
