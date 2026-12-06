import Link from "next/link";
import { ArrowRight, Ban, CalendarClock, Clock, Shield } from "lucide-react";
import { formatNumber } from "@/lib/i18n";
import { getServerTranslations } from "@/lib/i18n/server";
import type { DashboardMetrics } from "@/lib/dashboard/metrics";
import { getNavItemsForRole } from "@/lib/navigation";
import type { BeneficiaryStatus, Profile } from "@/types/database";

interface DashboardOverviewProps {
  profile: Profile;
  metrics: DashboardMetrics;
}

const STATUS_CARDS: Array<{
  key: BeneficiaryStatus;
  badgeClass: string;
  barClass: string;
}> = [
  {
    key: "submitted",
    badgeClass: "border-blue-200 bg-blue-50/70 text-blue-900",
    barClass: "bg-blue-600",
  },
  {
    key: "approved",
    badgeClass: "border-emerald-200 bg-emerald-50/70 text-emerald-900",
    barClass: "bg-emerald-600",
  },
  {
    key: "returned",
    badgeClass: "border-amber-200 bg-amber-50/70 text-amber-900",
    barClass: "bg-amber-500",
  },
  {
    key: "draft",
    badgeClass: "border-slate-200 bg-slate-50 text-slate-900",
    barClass: "bg-slate-400",
  },
  {
    key: "rejected",
    badgeClass: "border-red-200 bg-red-50/70 text-red-900",
    barClass: "bg-red-500",
  },
];

export async function DashboardOverview({
  profile,
  metrics,
}: DashboardOverviewProps) {
  const { locale, t } = await getServerTranslations();
  const isMember = profile.role === "team_member";
  const quickLinks = getNavItemsForRole(profile.role, t).filter(
    (item) => item.href !== "/dashboard"
  );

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
    <div className="space-y-6">
      {/* Header Summary Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-emerald-700">
              {t.dashboard.welcome}
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              {profile.full_name}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {t.dashboard.phaseNote}
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-right">
            <p className="text-xs font-medium text-emerald-700">
              {t.dashboard.totalApplications}
            </p>
            <p className="text-2xl font-bold text-emerald-950">
              {formatNumber(metrics.statusCounts.total, locale)}
            </p>
          </div>
        </div>

        <dl className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-3.5">
            <dt className="text-xs font-medium text-slate-500">
              {t.dashboard.roleLabel}
            </dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900">
              {t.roles[profile.role]}
            </dd>
          </div>
          <div className="rounded-xl bg-slate-50 p-3.5">
            <dt className="text-xs font-medium text-slate-500">
              {t.dashboard.districtLabel}
            </dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900">
              {profile.district
                ? `${profile.district.name} (${profile.district.code})`
                : t.dashboard.notAssigned}
            </dd>
          </div>
          <div className="rounded-xl bg-slate-50 p-3.5">
            <dt className="text-xs font-medium text-slate-500">
              {t.dashboard.teamCodeLabel}
            </dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900">
              {profile.team_code || t.dashboard.notAssigned}
            </dd>
          </div>
        </dl>
      </div>

      {/* Pending Applications Callout (super_admin & team_leader) */}
      {!isMember && (
        <div className="flex flex-col gap-3 rounded-2xl border border-blue-200 bg-blue-50/80 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                {t.dashboard.pendingReviewTitle}
              </p>
              <p className="text-2xl font-bold text-blue-950">
                {formatNumber(metrics.statusCounts.submitted, locale)}
              </p>
            </div>
          </div>

          <Link
            href="/applications?status=submitted"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-700"
          >
            {t.dashboard.pendingReviewAction}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}

      {/* ID Card Lifecycle Summary Cards (super_admin only) */}
      {profile.role === "super_admin" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 sm:p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-600 text-white">
                <CalendarClock className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">
                  {t.dashboard.expiringCardsTitle}
                </p>
                <p className="text-2xl font-bold text-amber-950">
                  {formatNumber(metrics.expiringCards30Days, locale)}
                </p>
              </div>
            </div>

            <Link
              href="/id-cards?cardState=expiring_soon"
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 text-xs font-semibold text-white transition hover:bg-amber-700"
            >
              {t.dashboard.viewCardsAction}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50/70 p-4 sm:p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-600 text-white">
                <Ban className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-red-800">
                  {t.dashboard.cancelledCardsTitle}
                </p>
                <p className="text-2xl font-bold text-red-950">
                  {formatNumber(metrics.cancelledCards, locale)}
                </p>
              </div>
            </div>

            <Link
              href="/id-cards?cardState=cancelled"
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-red-600 px-3.5 text-xs font-semibold text-white transition hover:bg-red-700"
            >
              {t.dashboard.viewCardsAction}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}

      {/* Status Counts Grid */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            {t.dashboard.statusBreakdownTitle}
          </h2>
          {isMember && (
            <Link
              href="/applications"
              className="text-xs font-semibold text-emerald-700 hover:underline"
            >
              {t.dashboard.myApplicationsLink}
            </Link>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {STATUS_CARDS.map((card) => {
            const count = metrics.statusCounts[card.key];
            return (
              <Link
                key={card.key}
                href={`/applications?status=${card.key}`}
                className={`rounded-xl border p-3.5 transition hover:shadow-sm ${card.badgeClass}`}
              >
                <p className="text-xs font-medium">
                  {t.applications.statuses[card.key]}
                </p>
                <p className="mt-1 text-2xl font-bold">
                  {formatNumber(count, locale)}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Charts for super_admin and team_leader */}
      {!isMember && (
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
              <p className="text-sm text-slate-500">
                {t.dashboard.noChartData}
              </p>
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
              <p className="text-sm text-slate-500">
                {t.dashboard.noChartData}
              </p>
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
              <p className="text-sm text-slate-500">
                {t.dashboard.noChartData}
              </p>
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
              <p className="text-sm text-slate-500">
                {t.dashboard.noChartData}
              </p>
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
      )}

      {/* Quick Actions */}
      <div>
        <h2 className="mb-3 text-base font-semibold text-slate-900">
          {t.dashboard.quickLinksTitle}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {quickLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex min-h-14 items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-sm font-semibold text-slate-800 shadow-sm transition hover:border-emerald-300 hover:bg-emerald-50/40"
            >
              <span>{item.label}</span>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </Link>
          ))}
          <Link
            href="/security"
            className="flex min-h-14 items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-sm font-semibold text-slate-800 shadow-sm transition hover:border-emerald-300 hover:bg-emerald-50/40"
          >
            <span className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-emerald-600" />
              {t.nav.security}
            </span>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </Link>
        </div>
      </div>
    </div>
  );
}
