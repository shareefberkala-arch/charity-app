export type UserRole = "super_admin" | "team_leader" | "team_member";

export interface District {
  id: number;
  name: string;
  code: string;
  created_at?: string;
}

export interface Profile {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  role: UserRole;
  district_id: number | null;
  team_code: string | null;
  leader_id: string | null;
  created_at?: string;
  district?: District | null;
  leader?: Pick<Profile, "id" | "full_name" | "team_code"> | null;
}
