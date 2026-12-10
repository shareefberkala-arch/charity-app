import type { SupabaseClient } from "@supabase/supabase-js";
import { parsePositiveInt } from "@/lib/applications/filters";
import {
  buildAidTypeLabelMap,
  loadAidTypes,
  loadDivisions,
  resolveAidTypeLabel,
} from "@/lib/applications/lookups";
import { addDaysIsoUtc, getTodayIsoUtc } from "@/lib/cards/lifecycle";
import { DEFAULT_LOCALE, getIntlLocale, type Locale } from "@/lib/i18n";
import { timeAsync } from "@/lib/perf/timing";
import type { BeneficiaryStatus, District, UserRole } from "@/types/database";

export interface StatusCounts {
  draft: number;
  submitted: number;
  approved: number;
  rejected: number;
  returned: number;
  total: number;
}

export interface DistrictMetric {
  id: number;
  name: string;
  code: string;
  count: number;
}

export interface DivisionMetric {
  id: number;
  name: string;
  districtCode: string;
  count: number;
}

export interface MonthlyTrendPoint {
  key: string;
  label: string;
  submitted: number;
  approved: number;
}

export interface AidTypeMetric {
  aidType: string;
  count: number;
}

export interface PrimaryDashboardMetrics {
  statusCounts: StatusCounts;
  expiringCards30Days: number;
  cancelledCards: number;
}

export interface SecondaryDashboardMetrics {
  districtMetrics: DistrictMetric[];
  divisionMetrics: DivisionMetric[];
  monthlyTrend: MonthlyTrendPoint[];
  aidTypeMetrics: AidTypeMetric[];
}

export interface DashboardMetrics
  extends PrimaryDashboardMetrics,
    SecondaryDashboardMetrics {}

const ALL_STATUSES: BeneficiaryStatus[] = [
  "draft",
  "submitted",
  "approved",
  "rejected",
  "returned",
];

const SUBMITTED_PIPELINE_STATUSES: BeneficiaryStatus[] = [
  "submitted",
  "approved",
  "rejected",
  "returned",
];

function getLast12Months(locale: Locale = DEFAULT_LOCALE): Array<{
  key: string;
  label: string;
  startIso: string;
  endIso: string;
}> {
  const now = new Date();
  const baseYear = now.getUTCFullYear();
  const baseMonth = now.getUTCMonth();
  const formatter = new Intl.DateTimeFormat(getIntlLocale(locale), {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  });

  const buckets: Array<{
    key: string;
    label: string;
    startIso: string;
    endIso: string;
  }> = [];

  for (let offset = 11; offset >= 0; offset--) {
    const start = new Date(Date.UTC(baseYear, baseMonth - offset, 1, 0, 0, 0));
    const end = new Date(Date.UTC(baseYear, baseMonth - offset + 1, 1, 0, 0, 0));
    const key = `${start.getUTCFullYear()}-${String(start.getUTCMonth() + 1).padStart(2, "0")}`;
    buckets.push({
      key,
      label: formatter.format(start),
      startIso: start.toISOString(),
      endIso: end.toISOString(),
    });
  }

  return buckets;
}

async function fetchBeneficiaryBreakdownRows(
  supabase: SupabaseClient
): Promise<
  Array<{
    district_id: number | null;
    division_id: number | null;
    aid_type: string | null;
  }>
> {
  const rows: Array<{
    district_id: number | null;
    division_id: number | null;
    aid_type: string | null;
  }> = [];
  const CHUNK = 1000;

  for (let offset = 0; offset < 25000; offset += CHUNK) {
    const { data, error } = await supabase
      .from("beneficiaries")
      .select("district_id, division_id, aid_type")
      .range(offset, offset + CHUNK - 1);

    if (error || !data || data.length === 0) break;

    for (const row of data) {
      rows.push({
        district_id: row.district_id != null ? Number(row.district_id) : null,
        division_id: row.division_id != null ? Number(row.division_id) : null,
        aid_type: row.aid_type != null ? String(row.aid_type) : null,
      });
    }

    if (data.length < CHUNK) break;
  }

  return rows;
}

export async function loadPrimaryDashboardMetrics(
  supabase: SupabaseClient,
  role: UserRole
): Promise<PrimaryDashboardMetrics> {
  const todayIso = getTodayIsoUtc();
  const in30DaysIso = addDaysIsoUtc(30);

  const statusPromises = ALL_STATUSES.map(async (status) => {
    const { count } = await supabase
      .from("beneficiaries")
      .select("id", { count: "exact", head: true })
      .eq("status", status);
    return [status, count ?? 0] as const;
  });

  const [statusEntries, expiringCardsRes, cancelledCardsRes] =
    await Promise.all([
      timeAsync("dashboard.statusCounts", () => Promise.all(statusPromises)),
      role === "super_admin"
        ? timeAsync("dashboard.expiringCards", async () =>
            await supabase
              .from("beneficiaries")
              .select("id", { count: "exact", head: true })
              .eq("status", "approved")
              .eq("card_status", "active")
              .gte("card_valid_until", todayIso)
              .lte("card_valid_until", in30DaysIso)
          )
        : Promise.resolve({ count: 0 }),
      role === "super_admin"
        ? timeAsync("dashboard.cancelledCards", async () =>
            await supabase
              .from("beneficiaries")
              .select("id", { count: "exact", head: true })
              .eq("status", "approved")
              .eq("card_status", "cancelled")
          )
        : Promise.resolve({ count: 0 }),
    ]);

  const countsMap = Object.fromEntries(statusEntries) as Record<
    BeneficiaryStatus,
    number
  >;
  const total = ALL_STATUSES.reduce((sum, s) => sum + countsMap[s], 0);

  return {
    statusCounts: { ...countsMap, total },
    expiringCards30Days: expiringCardsRes.count ?? 0,
    cancelledCards: cancelledCardsRes.count ?? 0,
  };
}

export async function loadSecondaryDashboardMetrics(
  supabase: SupabaseClient,
  role: UserRole,
  locale: Locale = DEFAULT_LOCALE
): Promise<SecondaryDashboardMetrics> {
  if (role === "team_member") {
    return {
      districtMetrics: [],
      divisionMetrics: [],
      monthlyTrend: [],
      aidTypeMetrics: [],
    };
  }

  const months = getLast12Months(locale);

  const [
    districtsRes,
    divisionsList,
    aidTypesMaster,
    breakdownRows,
    trendEntries,
  ] = await Promise.all([
    timeAsync("dashboard.districts", async () =>
      await supabase
        .from("districts")
        .select("id, name, code")
        .order("name", { ascending: true })
    ),
    timeAsync("dashboard.divisions", () => loadDivisions(supabase)),
    timeAsync("dashboard.aidTypesMaster", () =>
      loadAidTypes(supabase, { activeOnly: false })
    ),
    timeAsync("dashboard.breakdownRows", () =>
      fetchBeneficiaryBreakdownRows(supabase)
    ),
    timeAsync("dashboard.monthlyTrend", () =>
      Promise.all(
        months.map(async (bucket) => {
          const [subRes, appRes] = await Promise.all([
            supabase
              .from("beneficiaries")
              .select("id", { count: "exact", head: true })
              .in("status", SUBMITTED_PIPELINE_STATUSES)
              .gte("created_at", bucket.startIso)
              .lt("created_at", bucket.endIso),
            supabase
              .from("beneficiaries")
              .select("id", { count: "exact", head: true })
              .eq("status", "approved")
              .gte("created_at", bucket.startIso)
              .lt("created_at", bucket.endIso),
          ]);
          return {
            key: bucket.key,
            label: bucket.label,
            submitted: subRes.count ?? 0,
            approved: appRes.count ?? 0,
          };
        })
      )
    ),
  ]);

  const districts = ((districtsRes.data as District[]) ?? []).map((d) => ({
    ...d,
    id: Number(d.id),
  }));
  const districtMap = new Map<number, District>(
    districts.map((d) => [Number(d.id), d])
  );

  const districtCountMap = new Map<number, number>();
  const divisionCountMap = new Map<number, number>();
  const aidCounts = new Map<string, number>();

  for (const row of breakdownRows) {
    const distId = parsePositiveInt(row.district_id);
    if (distId) {
      districtCountMap.set(distId, (districtCountMap.get(distId) ?? 0) + 1);
    }

    const divId = parsePositiveInt(row.division_id);
    if (divId) {
      divisionCountMap.set(divId, (divisionCountMap.get(divId) ?? 0) + 1);
    }

    const label = String(row.aid_type ?? "").trim();
    if (label) {
      aidCounts.set(label, (aidCounts.get(label) ?? 0) + 1);
    }
  }

  const districtMetricsRaw: DistrictMetric[] = districts.map((d) => ({
    id: Number(d.id),
    name: String(d.name),
    code: String(d.code),
    count: districtCountMap.get(Number(d.id)) ?? 0,
  }));

  const districtMetrics = (
    role === "team_leader"
      ? districtMetricsRaw.filter((d) => d.count > 0)
      : districtMetricsRaw
  ).sort((a, b) => b.count - a.count);

  const divisionMetrics: DivisionMetric[] = divisionsList
    .map((div) => {
      const count = divisionCountMap.get(Number(div.id)) ?? 0;
      const dist = districtMap.get(Number(div.district_id));
      return {
        id: Number(div.id),
        name: div.name,
        districtCode: dist?.code ? String(dist.code) : "",
        count,
      };
    })
    .filter((d) => d.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const aidLabelMap = buildAidTypeLabelMap(aidTypesMaster, locale);
  const mergedAidCounts = new Map<string, number>();
  for (const [rawName, count] of aidCounts.entries()) {
    const displayLabel = resolveAidTypeLabel(rawName, aidLabelMap);
    mergedAidCounts.set(
      displayLabel,
      (mergedAidCounts.get(displayLabel) ?? 0) + count
    );
  }

  const aidTypeMetrics: AidTypeMetric[] = Array.from(mergedAidCounts.entries())
    .map(([aidType, count]) => ({ aidType, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  return {
    districtMetrics,
    divisionMetrics,
    monthlyTrend: trendEntries,
    aidTypeMetrics,
  };
}

export async function loadDashboardMetrics(
  supabase: SupabaseClient,
  role: UserRole,
  locale: Locale = DEFAULT_LOCALE
): Promise<DashboardMetrics> {
  const [primary, secondary] = await Promise.all([
    loadPrimaryDashboardMetrics(supabase, role),
    loadSecondaryDashboardMetrics(supabase, role, locale),
  ]);
  return { ...primary, ...secondary };
}
