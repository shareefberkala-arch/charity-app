import type { SupabaseClient } from "@supabase/supabase-js";
import type { Profile, TeamLeaderOption } from "@/types/database";

export async function getActiveTeamLeaders(
  supabase: SupabaseClient
): Promise<TeamLeaderOption[]> {
  const { data } = await supabase
    .from("profiles")
    .select(
      "id, full_name, team_code, district_id, is_active, district:districts(id, name, code)"
    )
    .eq("role", "team_leader")
    .not("district_id", "is", null)
    .order("full_name", { ascending: true });

  const rows = (data as Profile[] | null) ?? [];

  return rows
    .filter((row) => row.is_active !== false && row.district_id != null)
    .map((row) => ({
      id: String(row.id),
      full_name: String(row.full_name ?? ""),
      team_code: row.team_code ? String(row.team_code) : null,
      district_id: row.district_id != null ? Number(row.district_id) : null,
      district_name: row.district?.name ? String(row.district.name) : null,
      district_code: row.district?.code ? String(row.district.code) : null,
    }));
}
