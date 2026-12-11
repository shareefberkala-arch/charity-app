"use server";

import { revalidatePath } from "next/cache";
import { isMfaMandatoryForRole } from "@/lib/config/security";
import { getServerTranslations } from "@/lib/i18n/server";
import {
  createManualPaymentClaim,
  getFreshLicenseRow,
  getLicenseStatus,
  loadLatestLicensePaymentClaim,
} from "@/lib/license/server";
import { createClient } from "@/lib/supabase/server";
import type { LicensePaymentRecord } from "@/types/database";

export interface SubmitPaymentClaimInput {
  payerName: string;
  amountInr: string;
  paymentDate: string;
  utr: string;
  note?: string;
}

export interface SubmitPaymentClaimResult {
  ok: boolean;
  error?: string;
  field?: "payerName" | "amountInr" | "paymentDate" | "utr" | "note";
  claim?: LicensePaymentRecord;
}

export interface PollActivationResult {
  ok: boolean;
  isActive: boolean;
  claim?: LicensePaymentRecord | null;
}

function getTodayIstDateString(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function getMinAllowedDateString(todayIso: string): string {
  const [y, m, d] = todayIso.split("-").map(Number);
  const utcMs = Date.UTC(y, m - 1, d) - 90 * 24 * 60 * 60 * 1000;
  return new Date(utcMs).toISOString().slice(0, 10);
}

function isValidIsoCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export async function submitManualPaymentClaimAction(
  input: SubmitPaymentClaimInput
): Promise<SubmitPaymentClaimResult> {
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

  const [{ data: profile }, { data: aalData }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, role, is_active")
      .eq("id", user.id)
      .maybeSingle(),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);

  if (
    !profile ||
    profile.is_active === false ||
    profile.role !== "super_admin"
  ) {
    return { ok: false, error: t.app.unexpectedError };
  }

  if (isMfaMandatoryForRole("super_admin") && aalData?.currentLevel !== "aal2") {
    return { ok: false, error: t.app.unexpectedError };
  }

  const payerName = String(input.payerName ?? "").trim();
  if (!payerName) {
    return { ok: false, field: "payerName", error: t.activation.payerNameRequired };
  }

  const rawAmount = String(input.amountInr ?? "").trim();
  const parsedAmount = Number(rawAmount);
  const amountPaise = Number.isFinite(parsedAmount)
    ? Math.round(parsedAmount * 100)
    : 0;
  if (!rawAmount || !Number.isFinite(parsedAmount) || amountPaise <= 0) {
    return { ok: false, field: "amountInr", error: t.activation.amountInvalid };
  }

  let license;
  try {
    license = await getFreshLicenseRow();
  } catch {
    return { ok: false, error: t.activation.temporaryTitle };
  }

  if (license.status === "active") {
    return { ok: false, error: t.activation.alreadyActive };
  }

  if (
    license.amount_paise != null &&
    Number(license.amount_paise) > 0 &&
    amountPaise !== Number(license.amount_paise)
  ) {
    return { ok: false, field: "amountInr", error: t.activation.amountMismatch };
  }

  const paymentDate = String(input.paymentDate ?? "").trim();
  if (!isValidIsoCalendarDate(paymentDate)) {
    return { ok: false, field: "paymentDate", error: t.activation.dateInvalid };
  }

  const todayStr = getTodayIstDateString();
  const minDateStr = getMinAllowedDateString(todayStr);

  if (paymentDate > todayStr) {
    return {
      ok: false,
      field: "paymentDate",
      error: t.activation.dateFutureError,
    };
  }
  if (paymentDate < minDateStr) {
    return {
      ok: false,
      field: "paymentDate",
      error: t.activation.dateTooOldError,
    };
  }

  const utr = String(input.utr ?? "")
    .trim()
    .toUpperCase();
  if (!/^[A-Z0-9]{8,35}$/.test(utr)) {
    return { ok: false, field: "utr", error: t.activation.utrInvalid };
  }

  const note = String(input.note ?? "").trim();
  if (note.length > 200) {
    return { ok: false, field: "note", error: t.activation.noteTooLong };
  }

  const result = await createManualPaymentClaim({
    createdByUserId: String(user.id),
    payerName,
    amountPaise,
    paymentDate,
    utr,
    note: note || null,
  });

  if (!result.ok) {
    switch (result.code) {
      case "already_active":
        return { ok: false, error: t.activation.alreadyActive };
      case "open_claim_exists":
        return { ok: false, error: t.activation.openClaimExists };
      case "rate_limited":
        return { ok: false, error: t.activation.rateLimited };
      case "duplicate_utr":
        return { ok: false, field: "utr", error: t.activation.duplicateUtr };
      default:
        return { ok: false, error: t.app.unexpectedError };
    }
  }

  revalidatePath("/activate");
  revalidatePath("/license-admin");

  return { ok: true, claim: result.claim };
}

export async function pollActivationStatusAction(): Promise<PollActivationResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, isActive: false };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.is_active === false) {
    return { ok: false, isActive: false };
  }

  try {
    const statusState = await getLicenseStatus();
    if (statusState.isActive) {
      return { ok: true, isActive: true };
    }

    if (profile.role === "super_admin") {
      const claim = await loadLatestLicensePaymentClaim();
      return { ok: true, isActive: false, claim };
    }

    return { ok: true, isActive: false };
  } catch {
    return { ok: false, isActive: false };
  }
}
