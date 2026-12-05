import { ApplicationForm } from "@/components/applications/ApplicationForm";
import { getActiveTeamLeaders } from "@/lib/applications/leaders";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export default async function NewApplicationPage() {
  const profile = await requireRole([
    "super_admin",
    "team_member",
    "team_leader",
  ]);

  if (profile.role === "super_admin") {
    const supabase = await createClient();
    const teamLeaders = await getActiveTeamLeaders(supabase);

    return (
      <ApplicationForm
        userId={String(profile.id)}
        isSuperAdmin
        teamLeaders={teamLeaders}
        enteredByAdmin
      />
    );
  }

  return <ApplicationForm userId={String(profile.id)} />;
}
