import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_LOCALE, getIntlLocale, type Locale } from "@/lib/i18n";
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

export interface DashboardMetrics {
  statusCounts: StatusCounts;
  districtMetrics: DistrictMetric[];
  monthlyTrend: MonthlyTrendPoint[];
  aidTypeMetrics: AidTypeMetric[];
}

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

export async function loadDashboardMetrics(
  supabase: SupabaseClient,
  role: UserRole,
  locale: Locale = DEFAULT_LOCALE
): Promise<DashboardMetrics> {
  // Always compute status counts via head:true exact count queries (0 rows downloaded).
  const statusPromises = ALL_STATUSES.map(async (status) => {
    const { count } = await supabase
      .from("beneficiaries")
      .select("id", { count: "exact", head: true })
      .eq("status", status);
    return [status, count ?? 0] as const;
  });

  if (role === "team_member") {
    const entries = await Promise.all(statusPromises);
    const countsMap = Object.fromEntries(entries) as Record<
      BeneficiaryStatus,
      number
    >;
    const total = ALL_STATUSES.reduce((sum, s) => sum + countsMap[s], 0);

    return {
      statusCounts: { ...countsMap, total },
      districtMetrics: [],
      monthlyTrend: [],
      aidTypeMetrics: [],
    };
  }

  const months = getLast12Months(locale);

  const [statusEntries, districtsRes, aidTypeRows, trendEntries] =
    await Promise.all([
      Promise.all(statusPromises),
      supabase
        .from("districts")
        .select("id, name, code")
        .order("name", { ascending: true }),
      supabase.from("beneficiaries").select("aid_type").limit(5000),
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
      ),
    ]);

  const countsMap = Object.fromEntries(statusEntries) as Record<
    BeneficiaryStatus,
    number
  >;
  const total = ALL_STATUSES.reduce((sum, s) => sum + countsMap[s], 0);

  const districts = (districtsRes.data as District[]) ?? [];
  const districtMetricsRaw = await Promise.all(
    districts.map(async (d) => {
      const { count } = await supabase
        .from("beneficiaries")
        .select("id", { count: "exact", head: true })
        .eq("district_id", Number(d.id));
      return {
        id: Number(d.id),
        name: String(d.name),
        code: String(d.code),
        count: count ?? 0,
      };
    })
  );

  // For team_leader, show districts with >0 applications (or all if admin).
  const districtMetrics = (
    role === "team_leader"
      ? districtMetricsRaw.filter((d) => d.count > 0)
      : districtMetricsRaw
  ).sort((a, b) => b.count - a.count);

  const aidCounts = new Map<string, number>();
  for (const row of aidTypeRows.data ?? []) {
    const label = String(row.aid_type ?? "").trim();
    if (!label) continue;
    aidCounts.set(label, (aidCounts.get(label) ?? 0) + 1);
  }

  const aidTypeMetrics: AidTypeMetric[] = Array.from(aidCounts.entries())
    .map(([aidType, count]) => ({ aidType, count }))
    .sort((a, b) => b.count - a.count);

  return {
    statusCounts: { ...countsMap, total },
    districtMetrics,
    monthlyTrend: trendEntries,
    aidTypeMetrics,
  };
}
