import { ApplicationForm } from "@/components/applications/ApplicationForm";
import { getActiveTeamLeaders } from "@/lib/applications/leaders";
import {
  loadAidTypes,
  loadDivisions,
  loadUnits,
} from "@/lib/applications/lookups";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

interface NewApplicationPageProps {
  searchParams: Promise<{
    localDraft?: string;
  }>;
}

export default async function NewApplicationPage({
  searchParams,
}: NewApplicationPageProps) {
  const params = await searchParams;
  const profile = await requireRole([
    "super_admin",
    "team_member",
    "team_leader",
  ]);

  const supabase = await createClient();
  const isSuperAdmin = profile.role === "super_admin";

  const [teamLeaders, divisions, units, aidTypes] = await Promise.all([
    isSuperAdmin ? getActiveTeamLeaders(supabase) : Promise.resolve([]),
    loadDivisions(supabase),
    loadUnits(supabase),
    loadAidTypes(supabase, { activeOnly: true }),
  ]);

  return (
    <ApplicationForm
      userId={String(profile.id)}
      currentRole={profile.role}
      userDistrict={profile.district ?? null}
      isSuperAdmin={isSuperAdmin}
      teamLeaders={teamLeaders}
      initialDivisions={divisions}
      initialUnits={units}
      initialAidTypes={aidTypes}
      enteredByAdmin={isSuperAdmin}
      localDraftId={params.localDraft ?? null}
    />
  );
}
