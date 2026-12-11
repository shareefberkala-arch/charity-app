import "server-only";

import { revalidateTag, unstable_cache } from "next/cache";
import { getAuthSession, getCurrentUserProfile } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/server";
import type {
  AppLicenseRecord,
  AppLicenseStatus,
  LicensePaymentRecord,
} from "@/types/database";

export const LICENSE_CACHE_TAG = "license";

const APP_LICENSE_SELECT =
  "id, status, amount_paise, currency, activated_by, activated_by_email, activated_at, note, updated_at";

const LICENSE_PAYMENT_SELECT =
  "id, provider, order_id, payment_id, amount_paise, status, payer_name, payment_date, note, created_by, created_at, paid_at, reviewed_by, reviewed_at, review_note";

export class LicenseLockedError extends Error {
  constructor(message = "Application license is not active.") {
    super(message);
    this.name = "LicenseLockedError";
  }
}

export class LicenseTemporaryError extends Error {
  constructor(message = "Unable to verify application license status.") {
    super(message);
    this.name = "LicenseTemporaryError";
  }
}

async function fetchLicenseRowWithRetry(): Promise<AppLicenseRecord> {
  let lastErr: unknown = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const admin = createAdminClient();
      const { data, error } = await admin
        .from("app_license")
        .select(APP_LICENSE_SELECT)
        .eq("id", true)
        .maybeSingle();

      if (!error && data) {
        return data as AppLicenseRecord;
      }
      lastErr = error ?? new Error("License row not found");
    } catch (err) {
      lastErr = err;
    }
  }

  throw new LicenseTemporaryError(
    lastErr instanceof Error ? lastErr.message : "License lookup failed"
  );
}

const getCachedLicenseRow = unstable_cache(
  async () => fetchLicenseRowWithRetry(),
  ["app-license-status-v1"],
  { revalidate: 30, tags: [LICENSE_CACHE_TAG] }
);

export async function getLicenseStatus(): Promise<{
  status: AppLicenseStatus;
  isActive: boolean;
  license: AppLicenseRecord;
}> {
  const license = await getCachedLicenseRow();
  return {
    status: license.status,
    isActive: license.status === "active",
    license,
  };
}

export async function getFreshLicenseRow(): Promise<AppLicenseRecord> {
  return fetchLicenseRowWithRetry();
}

export async function assertLicenseActive(): Promise<AppLicenseRecord> {
  const { isActive, license } = await getLicenseStatus();
  if (!isActive) {
    throw new LicenseLockedError();
  }
  return license;
}

export async function checkLicenseActiveForAction(
  lockedErrorMessage: string,
  temporaryErrorMessage: string
): Promise<string | null> {
  try {
    await assertLicenseActive();
    return null;
  } catch (err) {
    if (err instanceof LicenseLockedError) {
      return lockedErrorMessage;
    }
    return temporaryErrorMessage;
  }
}

function getApproverEmailSet(): Set<string> {
  const raw = String(process.env.LICENSE_APPROVER_EMAILS ?? "").trim();
  if (!raw) return new Set();
  return new Set(
    raw
      .split(",")
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function isLicenseApproverEmail(
  email: string | null | undefined
): boolean {
  const cleanEmail = String(email ?? "").trim().toLowerCase();
  if (!cleanEmail) return false;
  return getApproverEmailSet().has(cleanEmail);
}

export async function getCurrentApproverContext(): Promise<{
  isApprover: boolean;
  userId: string | null;
  email: string | null;
}> {
  try {
    const [session, { profile }] = await Promise.all([
      getAuthSession(),
      getCurrentUserProfile(),
    ]);

    if (!profile || profile.is_active === false) {
      return { isApprover: false, userId: null, email: null };
    }

    const cleanEmail = (profile.email || session.email || "").trim().toLowerCase();
    const isApprover =
      Boolean(cleanEmail) &&
      session.aal.currentLevel === "aal2" &&
      isLicenseApproverEmail(cleanEmail);

    return {
      isApprover,
      userId: session.userId,
      email: cleanEmail || null,
    };
  } catch {
    return { isApprover: false, userId: null, email: null };
  }
}

export async function loadLatestLicensePaymentClaim(): Promise<LicensePaymentRecord | null> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("license_payments")
    .select(LICENSE_PAYMENT_SELECT)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return (data as LicensePaymentRecord | null) ?? null;
}

export async function loadAllLicensePaymentClaims(): Promise<
  LicensePaymentRecord[]
> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("license_payments")
    .select(LICENSE_PAYMENT_SELECT)
    .order("created_at", { ascending: false });

  const claims = (data as LicensePaymentRecord[] | null) ?? [];
  const creatorIds = Array.from(
    new Set(
      claims
        .map((c) => c.created_by)
        .filter((id): id is string => Boolean(id))
        .map((id) => String(id))
    )
  );

  const creatorMap = new Map<string, string>();
  if (creatorIds.length > 0) {
    const { data: profiles } = await admin
      .from("profiles")
      .select("id, full_name")
      .in("id", creatorIds);

    for (const p of profiles ?? []) {
      creatorMap.set(String(p.id), String(p.full_name ?? ""));
    }
  }

  return claims.map((c) => ({
    ...c,
    created_by_name: c.created_by
      ? creatorMap.get(String(c.created_by)) ?? null
      : null,
  }));
}

export async function createManualPaymentClaim(params: {
  createdByUserId: string;
  payerName: string;
  amountPaise: number;
  paymentDate: string;
  utr: string;
  note: string | null;
}): Promise<
  | { ok: true; claim: LicensePaymentRecord }
  | {
      ok: false;
      code:
        | "already_active"
        | "open_claim_exists"
        | "rate_limited"
        | "duplicate_utr"
        | "db_error";
      message?: string;
    }
> {
  const admin = createAdminClient();
  const license = await fetchLicenseRowWithRetry();
  if (license.status === "active") {
    return { ok: false, code: "already_active" };
  }

  // Never trust client-submitted amount when license.amount_paise is configured.
  const finalAmountPaise =
    license.amount_paise != null && Number(license.amount_paise) > 0
      ? Number(license.amount_paise)
      : params.amountPaise;

  const since24hIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const [openRes, recentRes, dupUtrRes] = await Promise.all([
    admin
      .from("license_payments")
      .select("id", { count: "exact", head: true })
      .eq("status", "submitted"),
    admin
      .from("license_payments")
      .select("id", { count: "exact", head: true })
      .gte("created_at", since24hIso),
    admin
      .from("license_payments")
      .select("id")
      .ilike("payment_id", params.utr)
      .neq("status", "rejected")
      .limit(1)
      .maybeSingle(),
  ]);

  if ((openRes.count ?? 0) > 0) {
    return { ok: false, code: "open_claim_exists" };
  }

  if ((recentRes.count ?? 0) >= 5) {
    return { ok: false, code: "rate_limited" };
  }

  if (dupUtrRes.data?.id) {
    return { ok: false, code: "duplicate_utr" };
  }

  const orderId = `manual-${crypto.randomUUID()}`;
  const { data: inserted, error } = await admin
    .from("license_payments")
    .insert({
      provider: "manual",
      order_id: orderId,
      payment_id: params.utr,
      amount_paise: finalAmountPaise,
      status: "submitted",
      payer_name: params.payerName,
      payment_date: params.paymentDate,
      note: params.note || null,
      created_by: params.createdByUserId,
    })
    .select(LICENSE_PAYMENT_SELECT)
    .single();

  if (error || !inserted) {
    if (error?.code === "23505") {
      return { ok: false, code: "duplicate_utr" };
    }
    return { ok: false, code: "db_error", message: error?.message };
  }

  return { ok: true, claim: inserted as LicensePaymentRecord };
}

export async function approvePaymentClaimAndActivate(params: {
  claimId: string;
  approverEmail: string;
}): Promise<
  | { ok: true }
  | {
      ok: false;
      code: "already_processed" | "already_active" | "db_error";
      message?: string;
    }
> {
  const admin = createAdminClient();
  const nowIso = new Date().toISOString();

  // Conditional update ensures double-clicks or concurrent approvers cannot both approve.
  const { data: approvedRows, error: claimErr } = await admin
    .from("license_payments")
    .update({
      status: "approved",
      reviewed_by: params.approverEmail,
      reviewed_at: nowIso,
      paid_at: nowIso,
    })
    .eq("id", params.claimId)
    .eq("status", "submitted")
    .select("id, note");

  if (claimErr) {
    return { ok: false, code: "db_error", message: claimErr.message };
  }

  if (!approvedRows || approvedRows.length !== 1) {
    return { ok: false, code: "already_processed" };
  }

  const claimNote = approvedRows[0].note ? String(approvedRows[0].note) : null;

  const { data: activatedRows, error: licenseErr } = await admin
    .from("app_license")
    .update({
      status: "active",
      activated_by: "manual",
      activated_by_email: params.approverEmail,
      activated_at: nowIso,
      note: claimNote,
      updated_at: nowIso,
    })
    .eq("id", true)
    .neq("status", "active")
    .select("id");

  if (licenseErr || !activatedRows || activatedRows.length !== 1) {
    // Revert the claim if activating the license failed or raced.
    await admin
      .from("license_payments")
      .update({
        status: "submitted",
        reviewed_by: null,
        reviewed_at: null,
        paid_at: null,
      })
      .eq("id", params.claimId)
      .eq("status", "approved");

    if (licenseErr) {
      return { ok: false, code: "db_error", message: licenseErr.message };
    }
    return { ok: false, code: "already_active" };
  }

  revalidateTag(LICENSE_CACHE_TAG);
  return { ok: true };
}

export async function rejectPaymentClaimById(params: {
  claimId: string;
  approverEmail: string;
  reviewNote: string;
}): Promise<
  | { ok: true }
  | { ok: false; code: "already_processed" | "db_error"; message?: string }
> {
  const admin = createAdminClient();
  const nowIso = new Date().toISOString();

  const { data: rejectedRows, error } = await admin
    .from("license_payments")
    .update({
      status: "rejected",
      reviewed_by: params.approverEmail,
      reviewed_at: nowIso,
      review_note: params.reviewNote,
    })
    .eq("id", params.claimId)
    .eq("status", "submitted")
    .select("id");

  if (error) {
    return { ok: false, code: "db_error", message: error.message };
  }

  if (!rejectedRows || rejectedRows.length !== 1) {
    return { ok: false, code: "already_processed" };
  }

  return { ok: true };
}

export async function activateAppWithoutClaim(params: {
  approverEmail: string;
  note: string;
}): Promise<
  | { ok: true }
  | { ok: false; code: "already_active" | "db_error"; message?: string }
> {
  const admin = createAdminClient();
  const nowIso = new Date().toISOString();

  const { data: activatedRows, error } = await admin
    .from("app_license")
    .update({
      status: "active",
      activated_by: "manual",
      activated_by_email: params.approverEmail,
      activated_at: nowIso,
      note: params.note,
      updated_at: nowIso,
    })
    .eq("id", true)
    .neq("status", "active")
    .select("id");

  if (error) {
    return { ok: false, code: "db_error", message: error.message };
  }

  if (!activatedRows || activatedRows.length !== 1) {
    return { ok: false, code: "already_active" };
  }

  revalidateTag(LICENSE_CACHE_TAG);
  return { ok: true };
}

export async function suspendLicense(params: {
  approverEmail: string;
  reason: string;
}): Promise<
  | { ok: true }
  | { ok: false; code: "already_locked" | "db_error"; message?: string }
> {
  const admin = createAdminClient();
  const nowIso = new Date().toISOString();

  const { data: suspendedRows, error } = await admin
    .from("app_license")
    .update({
      status: "suspended",
      note: params.reason,
      updated_at: nowIso,
    })
    .eq("id", true)
    .eq("status", "active")
    .select("id");

  if (error) {
    return { ok: false, code: "db_error", message: error.message };
  }

  if (!suspendedRows || suspendedRows.length !== 1) {
    return { ok: false, code: "already_locked" };
  }

  revalidateTag(LICENSE_CACHE_TAG);
  return { ok: true };
}
