import { DashboardOverview } from "@/components/dashboard/DashboardOverview";
import { getCurrentUserProfile } from "@/lib/auth/session";
import { loadDashboardMetrics } from "@/lib/dashboard/metrics";
import { getServerLocale } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const [{ profile }, locale] = await Promise.all([
    getCurrentUserProfile(),
    getServerLocale(),
  ]);
  if (!profile) return null;

  const supabase = await createClient();
  const metrics = await loadDashboardMetrics(supabase, profile.role, locale);

  return <DashboardOverview profile={profile} metrics={metrics} />;
}
