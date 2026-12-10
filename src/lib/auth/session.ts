import { cache } from "react";
import { redirect } from "next/navigation";
import { timeAsync } from "@/lib/perf/timing";
import { createClient } from "@/lib/supabase/server";
import type { Profile, UserRole } from "@/types/database";

const PROFILE_SELECT =
  "id, full_name, phone, email, role, district_id, team_code, leader_id, is_active, created_at, district:districts(id, name, code)";

export const getAuthSession = cache(async (): Promise<{
  userId: string;
  email: string | null;
  mustChangePassword: boolean;
  aal: { currentLevel: string | null; nextLevel: string | null };
}> => {
  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await timeAsync(
    "session.getClaims",
    () => supabase.auth.getClaims()
  );

  const claims = claimsData?.claims;
  const userId = !claimsError && claims?.sub ? String(claims.sub) : null;

  if (!userId) {
    redirect("/login");
  }

  const appMetadata = (claims?.app_metadata ?? {}) as Record<string, unknown>;
  const mustChangePassword = appMetadata.must_change_password === true;

  const claimAal = claims?.aal ? String(claims.aal) : null;
  let aal = {
    currentLevel: claimAal,
    nextLevel: claimAal,
  };

  if (claimAal !== "aal2") {
    const { data: aalData } = await timeAsync("session.mfaAal", () =>
      supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    );
    aal = {
      currentLevel: aalData?.currentLevel ?? claimAal,
      nextLevel: aalData?.nextLevel ?? claimAal,
    };
  }

  return {
    userId,
    email: claims?.email ? String(claims.email) : null,
    mustChangePassword,
    aal,
  };
});

export const getCurrentUserProfile = cache(async (): Promise<{
  userId: string;
  email: string | null;
  mustChangePassword: boolean;
  profile: Profile | null;
  aal: { currentLevel: string | null; nextLevel: string | null };
}> => {
  const { userId, email, mustChangePassword, aal } = await getAuthSession();
  const supabase = await createClient();

  const { data: rawProfile } = await timeAsync("session.profileWithDistrict", async () =>
    await supabase
      .from("profiles")
      .select(PROFILE_SELECT)
      .eq("id", userId)
      .maybeSingle()
  );

  const profile = (rawProfile as unknown as Profile | null) ?? null;

  if (profile && profile.is_active === false) {
    redirect("/login?disabled=1");
  }

  return {
    userId,
    email,
    mustChangePassword,
    profile,
    aal,
  };
});

export async function requireRole(allowedRoles: UserRole[]): Promise<Profile> {
  const { profile } = await getCurrentUserProfile();
  if (
    !profile ||
    profile.is_active === false ||
    !allowedRoles.includes(profile.role)
  ) {
    redirect("/dashboard");
  }
  return profile;
}
