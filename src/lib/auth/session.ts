import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile, UserRole } from "@/types/database";

export async function getCurrentUserProfile(): Promise<{
  userId: string;
  email: string | null;
  profile: Profile | null;
  aal: { currentLevel: string | null; nextLevel: string | null };
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: aalData } =
    await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

  const { data: profile } = await supabase
    .from("profiles")
    .select("*, district:districts(id, name, code)")
    .eq("id", user.id)
    .maybeSingle();

  return {
    userId: user.id,
    email: user.email ?? null,
    profile: (profile as Profile | null) ?? null,
    aal: {
      currentLevel: aalData?.currentLevel ?? null,
      nextLevel: aalData?.nextLevel ?? null,
    },
  };
}

export async function requireRole(allowedRoles: UserRole[]): Promise<Profile> {
  const { profile } = await getCurrentUserProfile();
  if (!profile || !allowedRoles.includes(profile.role)) {
    redirect("/dashboard");
  }
  return profile;
}
