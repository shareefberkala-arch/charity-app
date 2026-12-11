"use server";

import { revalidatePath } from "next/cache";
import { getServerTranslations } from "@/lib/i18n/server";
import {
  activateAppWithoutClaim,
  approvePaymentClaimAndActivate,
  isLicenseApproverEmail,
  rejectPaymentClaimById,
  suspendLicense,
} from "@/lib/license/server";
import { createClient } from "@/lib/supabase/server";

export interface LicenseAdminActionResult {
  ok: boolean;
  error?: string;
}

async function assertFreshApprover() {
  const [supabase, { t }] = await Promise.all([
    createClient(),
    getServerTranslations(),
  ]);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { t, email: null as string | null, error: t.app.unexpectedError };
  }

  const [{ data: profile }, { data: aalData }] = await Promise.all([
    supabase
      .from("profiles")
      .select("email, is_active")
      .eq("id", user.id)
      .maybeSingle(),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);

  if (!profile || profile.is_active === false) {
    return { t, email: null as string | null, error: t.app.unexpectedError };
  }

  const cleanEmail = String(user.email || profile.email || "")
    .trim()
    .toLowerCase();

  if (
    !cleanEmail ||
    aalData?.currentLevel !== "aal2" ||
    !isLicenseApproverEmail(cleanEmail)
  ) {
    return { t, email: null as string | null, error: t.app.unexpectedError };
  }

  return { t, email: cleanEmail, error: null as string | null };
}

export async function approveClaimAction(
  claimId: string
): Promise<LicenseAdminActionResult> {
  const { t, email, error: authError } = await assertFreshApprover();
  if (authError || !email) {
    return { ok: false, error: authError || t.app.unexpectedError };
  }

  const cleanClaimId = String(claimId ?? "").trim();
  if (!cleanClaimId) {
    return { ok: false, error: t.app.unexpectedError };
  }

  const res = await approvePaymentClaimAndActivate({
    claimId: cleanClaimId,
    approverEmail: email,
  });

  if (!res.ok) {
    if (res.code === "already_processed") {
      return { ok: false, error: t.licenseAdmin.alreadyProcessedError };
    }
    if (res.code === "already_active") {
      return { ok: false, error: t.licenseAdmin.alreadyActiveError };
    }
    return { ok: false, error: t.app.unexpectedError };
  }

  revalidatePath("/license-admin");
  revalidatePath("/activate");
  revalidatePath("/dashboard");
  revalidatePath("/");

  return { ok: true };
}

export async function rejectClaimAction(
  claimId: string,
  reviewNote: string
): Promise<LicenseAdminActionResult> {
  const { t, email, error: authError } = await assertFreshApprover();
  if (authError || !email) {
    return { ok: false, error: authError || t.app.unexpectedError };
  }

  const cleanClaimId = String(claimId ?? "").trim();
  const cleanNote = String(reviewNote ?? "").trim();
  if (!cleanClaimId) {
    return { ok: false, error: t.app.unexpectedError };
  }
  if (!cleanNote) {
    return { ok: false, error: t.licenseAdmin.noteRequiredError };
  }

  const res = await rejectPaymentClaimById({
    claimId: cleanClaimId,
    approverEmail: email,
    reviewNote: cleanNote,
  });

  if (!res.ok) {
    if (res.code === "already_processed") {
      return { ok: false, error: t.licenseAdmin.alreadyProcessedError };
    }
    return { ok: false, error: t.app.unexpectedError };
  }

  revalidatePath("/license-admin");
  revalidatePath("/activate");

  return { ok: true };
}

export async function activateWithoutClaimAction(
  note: string
): Promise<LicenseAdminActionResult> {
  const { t, email, error: authError } = await assertFreshApprover();
  if (authError || !email) {
    return { ok: false, error: authError || t.app.unexpectedError };
  }

  const cleanNote = String(note ?? "").trim();
  if (!cleanNote) {
    return { ok: false, error: t.licenseAdmin.noteRequiredError };
  }

  const res = await activateAppWithoutClaim({
    approverEmail: email,
    note: cleanNote,
  });

  if (!res.ok) {
    if (res.code === "already_active") {
      return { ok: false, error: t.licenseAdmin.alreadyActiveError };
    }
    return { ok: false, error: t.app.unexpectedError };
  }

  revalidatePath("/license-admin");
  revalidatePath("/activate");
  revalidatePath("/dashboard");
  revalidatePath("/");

  return { ok: true };
}

export async function deactivateAppAction(
  reason: string,
  confirmationText: string
): Promise<LicenseAdminActionResult> {
  const { t, email, error: authError } = await assertFreshApprover();
  if (authError || !email) {
    return { ok: false, error: authError || t.app.unexpectedError };
  }

  const cleanReason = String(reason ?? "").trim();
  if (!cleanReason) {
    return { ok: false, error: t.licenseAdmin.noteRequiredError };
  }

  if (String(confirmationText ?? "").trim() !== "LOCK") {
    return { ok: false, error: t.licenseAdmin.deactivateConfirmMismatch };
  }

  const res = await suspendLicense({
    approverEmail: email,
    reason: cleanReason,
  });

  if (!res.ok) {
    if (res.code === "already_locked") {
      return { ok: false, error: t.licenseAdmin.alreadyLockedError };
    }
    return { ok: false, error: t.app.unexpectedError };
  }

  revalidatePath("/license-admin");
  revalidatePath("/activate");
  revalidatePath("/dashboard");
  revalidatePath("/");

  return { ok: true };
}
