"use server";

import { revalidatePath } from "next/cache";
import { securityConfig } from "@/lib/config/security";
import { getServerTranslations } from "@/lib/i18n/server";
import { createAdminClient, createClient } from "@/lib/supabase/server";

export interface ChangePasswordResult {
  ok: boolean;
  error?: string;
}

export async function changePasswordAction(input: {
  newPassword: string;
  confirmPassword: string;
}): Promise<ChangePasswordResult> {
  const [supabase, { t }] = await Promise.all([
    createClient(),
    getServerTranslations(),
  ]);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: t.app.unexpectedError };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.is_active === false) {
    return { ok: false, error: t.auth.accountDeactivated };
  }

  const newPassword = String(input.newPassword ?? "");
  const confirmPassword = String(input.confirmPassword ?? "");

  if (newPassword.length < securityConfig.minPasswordLength) {
    return { ok: false, error: t.passwordChange.minLengthError };
  }
  if (newPassword !== confirmPassword) {
    return { ok: false, error: t.passwordChange.mismatchError };
  }

  const { error: updatePasswordError } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (updatePasswordError) {
    return { ok: false, error: updatePasswordError.message };
  }

  const admin = createAdminClient();
  const existingAppMeta = (user.app_metadata ?? {}) as Record<string, unknown>;
  const { error: clearFlagError } = await admin.auth.admin.updateUserById(
    user.id,
    {
      app_metadata: {
        ...existingAppMeta,
        must_change_password: false,
      },
    }
  );

  if (clearFlagError) {
    return { ok: false, error: clearFlagError.message };
  }

  // Refresh session cookies so JWT claims reflect must_change_password = false immediately.
  await supabase.auth.refreshSession();
  revalidatePath("/", "layout");

  return { ok: true };
}
