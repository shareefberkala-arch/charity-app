import { loadSecondaryDashboardMetrics } from "@/lib/dashboard/metrics";
import { formatNumber, type Locale } from "@/lib/i18n";
import { getServerTranslations } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/types/database";

export function DashboardChartsSkeleton() {
  return (
    <div className="grid animate-pulse gap-5 lg:grid-cols-2">
      <div className="h-60 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-2" />
      <div className="h-56 rounded-2xl border border-slate-200 bg-white p-6" />
      <div className="h-56 rounded-2xl border border-slate-200 bg-white p-6" />
      <div className="h-56 rounded-2xl border border-slate-200 bg-white p-6" />
    </div>
  );
}

export async function DashboardCharts({
  role,
  locale,
}: {
  role: UserRole;
  locale: Locale;
}) {
  if (role === "team_member") return null;

  const supabase = await createClient();
  const [metrics, { t }] = await Promise.all([
    loadSecondaryDashboardMetrics(supabase, role, locale),
    getServerTranslations(),
  ]);

  const maxDistrictCount = Math.max(
    1,
    ...metrics.districtMetrics.map((d) => d.count)
  );
  const maxDivisionCount = Math.max(
    1,
    ...metrics.divisionMetrics.map((d) => d.count)
  );
  const maxAidCount = Math.max(
    1,
    ...metrics.aidTypeMetrics.map((a) => a.count)
  );
  const maxMonthlyCount = Math.max(
    1,
    ...metrics.monthlyTrend.flatMap((m) => [m.submitted, m.approved])
  );

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* Monthly Trend (Last 12 Months) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-2">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            {t.dashboard.monthlyTrendTitle}
          </h2>
          <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-blue-600" />
              {t.dashboard.submittedLegend}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" />
              {t.dashboard.approvedLegend}
            </span>
          </div>
        </div>

        {metrics.monthlyTrend.length === 0 ? (
          <p className="text-sm text-slate-500">{t.dashboard.noChartData}</p>
        ) : (
          <div className="overflow-x-auto pb-2">
            <div className="grid min-w-[540px] grid-cols-12 items-end gap-2 pt-4">
              {metrics.monthlyTrend.map((point) => {
                const subPct = Math.round(
                  (point.submitted / maxMonthlyCount) * 100
                );
                const appPct = Math.round(
                  (point.approved / maxMonthlyCount) * 100
                );
                return (
                  <div
                    key={point.key}
                    className="flex flex-col items-center gap-1.5"
                  >
                    <div className="flex h-36 w-full items-end justify-center gap-1">
                      <div
                        title={`${t.dashboard.submittedLegend}: ${point.submitted}`}
                        className="flex w-3 flex-col items-center justify-end"
                        style={{ height: "100%" }}
                      >
                        {point.submitted > 0 && (
                          <span className="mb-0.5 text-[10px] font-semibold text-blue-700">
                            {formatNumber(point.submitted, locale)}
                          </span>
                        )}
                        <div
                          className="w-full rounded-t bg-blue-600 transition-all"
                          style={{
                            height:
                              point.submitted > 0
                                ? `${Math.max(8, subPct)}%`
                                : "2px",
                            opacity: point.submitted > 0 ? 1 : 0.25,
                          }}
                        />
                      </div>

                      <div
                        title={`${t.dashboard.approvedLegend}: ${point.approved}`}
                        className="flex w-3 flex-col items-center justify-end"
                        style={{ height: "100%" }}
                      >
                        {point.approved > 0 && (
                          <span className="mb-0.5 text-[10px] font-semibold text-emerald-700">
                            {formatNumber(point.approved, locale)}
                          </span>
                        )}
                        <div
                          className="w-full rounded-t bg-emerald-600 transition-all"
                          style={{
                            height:
                              point.approved > 0
                                ? `${Math.max(8, appPct)}%`
                                : "2px",
                            opacity: point.approved > 0 ? 1 : 0.25,
                          }}
                        />
                      </div>
                    </div>

                    <span className="text-[10px] font-medium text-slate-500">
                      {point.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Applications by District */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="mb-4 text-base font-semibold text-slate-900">
          {t.dashboard.byDistrictTitle}
        </h2>
        {metrics.districtMetrics.length === 0 ? (
          <p className="text-sm text-slate-500">{t.dashboard.noChartData}</p>
        ) : (
          <div className="space-y-3">
            {metrics.districtMetrics.map((d) => {
              const pct = Math.round((d.count / maxDistrictCount) * 100);
              return (
                <div key={d.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800">
                      {d.name} ({d.code})
                    </span>
                    <span className="font-semibold text-slate-900">
                      {formatNumber(d.count, locale)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-emerald-600"
                      style={{
                        width: d.count > 0 ? `${Math.max(4, pct)}%` : "0%",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Applications by Division (Top 10) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="mb-4 text-base font-semibold text-slate-900">
          {t.dashboard.byDivisionTitle}
        </h2>
        {metrics.divisionMetrics.length === 0 ? (
          <p className="text-sm text-slate-500">{t.dashboard.noChartData}</p>
        ) : (
          <div className="space-y-3">
            {metrics.divisionMetrics.map((div) => {
              const pct = Math.round((div.count / maxDivisionCount) * 100);
              return (
                <div key={div.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800">
                      {div.name}
                      {div.districtCode ? ` (${div.districtCode})` : ""}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {formatNumber(div.count, locale)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-indigo-600"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Distribution of Aid Types (Top 10) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="mb-4 text-base font-semibold text-slate-900">
          {t.dashboard.aidTypeDistributionTitle}
        </h2>
        {metrics.aidTypeMetrics.length === 0 ? (
          <p className="text-sm text-slate-500">{t.dashboard.noChartData}</p>
        ) : (
          <div className="space-y-3">
            {metrics.aidTypeMetrics.map((item) => {
              const pct = Math.round((item.count / maxAidCount) * 100);
              return (
                <div key={item.aidType} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800">
                      {item.aidType}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {formatNumber(item.count, locale)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-blue-600"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
