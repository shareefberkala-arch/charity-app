"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { t } from "@/lib/i18n";

export interface CreateUserInput {
  fullName: string;
  phone: string;
  email: string;
  password: string;
  role: "team_leader" | "team_member";
  districtId?: string;
  teamCode?: string;
  leaderId?: string;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
}

export async function createTeamUserAction(
  input: CreateUserInput
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: t.app.unexpectedError };
  }

  const { data: callerProfile } = await supabase
    .from("profiles")
    .select("id, role, district_id")
    .eq("id", user.id)
    .maybeSingle();

  if (
    !callerProfile ||
    (callerProfile.role !== "super_admin" &&
      callerProfile.role !== "team_leader")
  ) {
    return { ok: false, error: t.app.unexpectedError };
  }

  const fullName = input.fullName.trim();
  const phone = input.phone.trim();
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  if (!fullName || !phone || !email) {
    return { ok: false, error: t.app.requiredField };
  }
  if (password.length < 8) {
    return { ok: false, error: t.users.passwordTooShort };
  }

  let targetRole: "team_leader" | "team_member";
  let resolvedDistrictId: string | null = null;
  let resolvedTeamCode: string | null = null;
  let resolvedLeaderId: string | null = null;

  if (callerProfile.role === "team_leader") {
    // Team leaders can only create members under themselves in their own district.
    if (!callerProfile.district_id) {
      return { ok: false, error: t.users.districtRequired };
    }
    targetRole = "team_member";
    resolvedDistrictId = callerProfile.district_id;
    resolvedLeaderId = callerProfile.id;
    resolvedTeamCode = null;
  } else {
    targetRole = input.role;

    if (targetRole === "team_leader") {
      const districtId = input.districtId?.trim() || "";
      const teamCode = input.teamCode?.trim().toUpperCase() || "";

      if (!districtId) {
        return { ok: false, error: t.users.districtRequired };
      }
      if (!teamCode) {
        return { ok: false, error: t.users.teamCodeRequired };
      }

      resolvedDistrictId = districtId;
      resolvedTeamCode = teamCode;
      resolvedLeaderId = null;
    } else {
      const leaderId = input.leaderId?.trim() || "";
      if (!leaderId) {
        return { ok: false, error: t.users.leaderRequired };
      }

      const { data: leader } = await supabase
        .from("profiles")
        .select("id, role, district_id")
        .eq("id", leaderId)
        .eq("role", "team_leader")
        .maybeSingle();

      if (!leader || !leader.district_id) {
        return { ok: false, error: t.users.leaderRequired };
      }

      resolvedDistrictId = leader.district_id;
      resolvedLeaderId = leader.id;
      resolvedTeamCode = null;
    }
  }

  const admin = createAdminClient();

  const { data: createdAuth, error: authError } =
    await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });

  if (authError || !createdAuth.user) {
    return {
      ok: false,
      error: authError?.message || t.app.unexpectedError,
    };
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: createdAuth.user.id,
    full_name: fullName,
    phone,
    email,
    role: targetRole,
    district_id: resolvedDistrictId,
    team_code: resolvedTeamCode,
    leader_id: resolvedLeaderId,
  });

  if (profileError) {
    // Avoid orphaned auth accounts if profile insertion fails.
    await admin.auth.admin.deleteUser(createdAuth.user.id);
    return { ok: false, error: profileError.message };
  }

  revalidatePath("/users");
  return { ok: true };
}
