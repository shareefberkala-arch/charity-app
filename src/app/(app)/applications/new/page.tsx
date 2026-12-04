import { ApplicationForm } from "@/components/applications/ApplicationForm";
import { requireRole } from "@/lib/auth/session";

export default async function NewApplicationPage() {
  const profile = await requireRole(["team_member", "team_leader"]);

  return <ApplicationForm userId={String(profile.id)} />;
}
