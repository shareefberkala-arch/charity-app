import { Suspense } from "react";
import {
  DashboardCharts,
  DashboardChartsSkeleton,
} from "@/components/dashboard/DashboardCharts";
import { DashboardOverview } from "@/components/dashboard/DashboardOverview";
import { getCurrentUserProfile } from "@/lib/auth/session";
import { loadPrimaryDashboardMetrics } from "@/lib/dashboard/metrics";
import { getServerLocale } from "@/lib/i18n/server";
import { timeAsync } from "@/lib/perf/timing";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  return timeAsync("page.dashboard.total", async () => {
    const [{ profile }, locale] = await Promise.all([
      getCurrentUserProfile(),
      getServerLocale(),
    ]);
    if (!profile) return null;

    const supabase = await createClient();
    const primaryMetrics = await loadPrimaryDashboardMetrics(
      supabase,
      profile.role
    );

    const chartsSlot =
      profile.role === "team_member" ? null : (
        <Suspense fallback={<DashboardChartsSkeleton />}>
          <DashboardCharts role={profile.role} locale={locale} />
        </Suspense>
      );

    return (
      <DashboardOverview
        profile={profile}
        metrics={primaryMetrics}
        chartsSlot={chartsSlot}
      />
    );
  });
}
