"use server";

import { revalidatePath } from "next/cache";
import { securityConfig } from "@/lib/config/security";
import { getServerTranslations } from "@/lib/i18n/server";
import { checkLicenseActiveForAction } from "@/lib/license/server";
import { createAdminClient, createClient } from "@/lib/supabase/server";

export interface CreateUserInput {
  fullName: string;
  phone: string;
  email: string;
  password: string;
  role: "team_leader" | "team_member";
  districtId?: number | string;
  teamCode?: string;
  leaderId?: string;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
}

function parseDistrictId(value: unknown): number | null {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
}

export async function createTeamUserAction(
  input: CreateUserInput
): Promise<ActionResult> {
  const [supabase, { t }] = await Promise.all([
    createClient(),
    getServerTranslations(),
  ]);
  const licenseError = await checkLicenseActiveForAction(
    t.activation.lockedActionError,
    t.activation.temporaryTitle
  );
  if (licenseError) {
    return { ok: false, error: licenseError };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: t.app.unexpectedError };
  }

  const { data: callerProfile } = await supabase
    .from("profiles")
    .select("id, role, district_id, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (
    !callerProfile ||
    callerProfile.is_active === false ||
    (callerProfile.role !== "super_admin" &&
      callerProfile.role !== "team_leader")
  ) {
    return { ok: false, error: t.app.unexpectedError };
  }

  const fullName = String(input.fullName ?? "").trim();
  const phone = String(input.phone ?? "").trim();
  const email = String(input.email ?? "").trim().toLowerCase();
  const password = String(input.password ?? "");

  if (!fullName || !phone || !email) {
    return { ok: false, error: t.app.requiredField };
  }
  if (password.length < securityConfig.minPasswordLength) {
    return { ok: false, error: t.users.passwordTooShort };
  }

  let targetRole: "team_leader" | "team_member";
  let resolvedDistrictId: number | null = null;
  let resolvedTeamCode: string | null = null;
  let resolvedLeaderId: string | null = null;

  if (callerProfile.role === "team_leader") {
    // Team leaders can only create members under themselves in their own district.
    const callerDistrictId = parseDistrictId(callerProfile.district_id);
    if (!callerDistrictId) {
      return { ok: false, error: t.users.districtRequired };
    }
    targetRole = "team_member";
    resolvedDistrictId = callerDistrictId;
    resolvedLeaderId = String(callerProfile.id);
    resolvedTeamCode = null;
  } else {
    const requestedRole = String(input.role ?? "").trim();
    if (requestedRole !== "team_leader" && requestedRole !== "team_member") {
      return { ok: false, error: t.app.unexpectedError };
    }
    targetRole = requestedRole;

    if (targetRole === "team_leader") {
      const rawDistrictId = String(input.districtId ?? "").trim();
      if (!rawDistrictId) {
        return { ok: false, error: t.users.districtRequired };
      }

      const parsedDistrictId = parseDistrictId(rawDistrictId);
      if (!parsedDistrictId) {
        return { ok: false, error: t.users.districtInvalid };
      }

      const teamCode = String(input.teamCode ?? "").trim().toUpperCase();
      if (!teamCode) {
        return { ok: false, error: t.users.teamCodeRequired };
      }

      resolvedDistrictId = parsedDistrictId;
      resolvedTeamCode = teamCode;
      resolvedLeaderId = null;
    } else {
      const leaderId = String(input.leaderId ?? "").trim();
      if (!leaderId) {
        return { ok: false, error: t.users.leaderRequired };
      }

      const { data: leader } = await supabase
        .from("profiles")
        .select("id, role, district_id, is_active")
        .eq("id", leaderId)
        .eq("role", "team_leader")
        .maybeSingle();

      const leaderDistrictId = parseDistrictId(leader?.district_id);
      if (!leader || leader.is_active === false || !leaderDistrictId) {
        return { ok: false, error: t.users.leaderRequired };
      }

      resolvedDistrictId = leaderDistrictId;
      resolvedLeaderId = String(leader.id);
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
      app_metadata: { must_change_password: true },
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
    is_active: true,
  });

  if (profileError) {
    // Avoid orphaned auth accounts if profile insertion fails.
    await admin.auth.admin.deleteUser(createdAuth.user.id);
    return { ok: false, error: profileError.message };
  }

  revalidatePath("/users");
  return { ok: true };
}

export async function toggleUserActiveAction(
  targetUserId: string,
  nextActive: boolean
): Promise<ActionResult> {
  const [supabase, { t }] = await Promise.all([
    createClient(),
    getServerTranslations(),
  ]);
  const licenseError = await checkLicenseActiveForAction(
    t.activation.lockedActionError,
    t.activation.temporaryTitle
  );
  if (licenseError) {
    return { ok: false, error: licenseError };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: t.app.unexpectedError };
  }

  const cleanTargetId = String(targetUserId ?? "").trim();
  if (!cleanTargetId || cleanTargetId === String(user.id)) {
    return { ok: false, error: t.app.unexpectedError };
  }

  const { data: callerProfile } = await supabase
    .from("profiles")
    .select("id, role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (
    !callerProfile ||
    callerProfile.is_active === false ||
    (callerProfile.role !== "super_admin" &&
      callerProfile.role !== "team_leader")
  ) {
    return { ok: false, error: t.app.unexpectedError };
  }

  const { data: targetProfile } = await supabase
    .from("profiles")
    .select("id, role, leader_id")
    .eq("id", cleanTargetId)
    .maybeSingle();

  if (!targetProfile || targetProfile.role === "super_admin") {
    return { ok: false, error: t.app.unexpectedError };
  }

  if (
    callerProfile.role === "team_leader" &&
    (targetProfile.role !== "team_member" ||
      String(targetProfile.leader_id ?? "") !== String(callerProfile.id))
  ) {
    return { ok: false, error: t.app.unexpectedError };
  }

  const admin = createAdminClient();
  const { data: updatedRows, error } = await admin
    .from("profiles")
    .update({ is_active: Boolean(nextActive) })
    .eq("id", cleanTargetId)
    .select("id");

  if (error) {
    return { ok: false, error: error.message };
  }

  if (!updatedRows || updatedRows.length !== 1) {
    return { ok: false, error: t.app.unexpectedError };
  }

  revalidatePath("/users");
  return { ok: true };
}
