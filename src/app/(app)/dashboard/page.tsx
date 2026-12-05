import { DashboardOverview } from "@/components/dashboard/DashboardOverview";
import { getCurrentUserProfile } from "@/lib/auth/session";
import { loadDashboardMetrics } from "@/lib/dashboard/metrics";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const { profile } = await getCurrentUserProfile();
  if (!profile) return null;

  const supabase = await createClient();
  const metrics = await loadDashboardMetrics(supabase, profile.role);

  return <DashboardOverview profile={profile} metrics={metrics} />;
}
