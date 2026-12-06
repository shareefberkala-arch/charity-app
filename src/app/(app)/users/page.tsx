import { UsersManager } from "@/components/users/UsersManager";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { District, Profile } from "@/types/database";

const USER_PROFILE_SELECT =
  "id, full_name, phone, email, role, district_id, team_code, leader_id, is_active, created_at, district:districts(id, name, code)";

export default async function UsersPage() {
  const currentProfile = await requireRole(["super_admin", "team_leader"]);
  const isSuperAdmin = currentProfile.role === "super_admin";

  const supabase = await createClient();

  let profileQuery = supabase
    .from("profiles")
    .select(USER_PROFILE_SELECT)
    .order("full_name", { ascending: true });

  if (!isSuperAdmin) {
    profileQuery = profileQuery.eq("leader_id", currentProfile.id);
  }

  const [districtsResult, profilesResult] = await Promise.all([
    isSuperAdmin
      ? supabase
          .from("districts")
          .select("id, name, code")
          .order("name", { ascending: true })
      : Promise.resolve({ data: [] as District[] }),
    profileQuery,
  ]);

  const districts = (districtsResult.data as unknown as District[]) ?? [];
  const profilesList = (profilesResult.data as unknown as Profile[]) ?? [];

  const profileMap = new Map<string, Profile>(
    profilesList.map((p) => [p.id, p])
  );
  profileMap.set(currentProfile.id, currentProfile);

  const usersWithLeader: Profile[] = profilesList.map((p) => {
    const leader = p.leader_id ? profileMap.get(p.leader_id) ?? null : null;
    return {
      ...p,
      leader: leader
        ? {
            id: leader.id,
            full_name: leader.full_name,
            team_code: leader.team_code,
          }
        : null,
    };
  });

  const leaders = usersWithLeader.filter((u) => u.role === "team_leader");

  return (
    <UsersManager
      isSuperAdmin={isSuperAdmin}
      currentProfile={currentProfile}
      users={usersWithLeader}
      districts={districts}
      leaders={leaders}
    />
  );
}
