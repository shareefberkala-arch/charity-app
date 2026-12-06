"use server";

import { revalidatePath } from "next/cache";
import { type Translations } from "@/lib/i18n";
import { getServerTranslations } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import type {
  AidRecordItem,
  ApplicationRemark,
  ApplicationRemarkKind,
} from "@/types/database";

export interface ApproveResult {
  ok: boolean;
  idNumber?: string | null;
  error?: string;
}

export interface ReviewResult {
  ok: boolean;
  error?: string;
}

async function assertSuperAdmin(t: Translations) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { supabase, error: t.app.unexpectedError };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.is_active === false || profile?.role !== "super_admin") {
    return { supabase, error: t.app.unexpectedError };
  }

  return { supabase, error: null };
}

function formatRpcError(
  error: {
    message?: string;
    details?: string | null;
    hint?: string | null;
  },
  fallback: string
): string {
  const parts = [error.message, error.details, error.hint]
    .map((part) => String(part ?? "").trim())
    .filter(Boolean);
  return parts.length > 0 ? parts.join(" — ") : fallback;
}

export async function approveBeneficiaryAction(
  beneficiaryId: string
): Promise<ApproveResult> {
  const { t } = await getServerTranslations();
  const { supabase, error: authError } = await assertSuperAdmin(t);
  if (authError) return { ok: false, error: authError };

  const cleanId = String(beneficiaryId ?? "").trim();
  if (!cleanId) {
    return { ok: false, error: t.app.unexpectedError };
  }

  const { data, error } = await supabase.rpc("approve_beneficiary", {
    p_id: cleanId,
  });

  if (error) {
    return { ok: false, error: formatRpcError(error, t.app.unexpectedError) };
  }

  revalidatePath("/applications");
  revalidatePath(`/applications/${cleanId}`);
  revalidatePath("/id-cards");

  return {
    ok: true,
    idNumber: data != null ? String(data) : null,
  };
}

export async function reviewBeneficiaryAction(
  beneficiaryId: string,
  status: "returned" | "rejected",
  note: string
): Promise<ReviewResult> {
  const { t } = await getServerTranslations();
  const { supabase, error: authError } = await assertSuperAdmin(t);
  if (authError) return { ok: false, error: authError };

  const cleanId = String(beneficiaryId ?? "").trim();
  const cleanStatus = String(status ?? "").trim();
  const cleanNote = String(note ?? "").trim();

  if (!cleanId || (cleanStatus !== "returned" && cleanStatus !== "rejected")) {
    return { ok: false, error: t.app.unexpectedError };
  }

  if (!cleanNote) {
    return { ok: false, error: t.adminReview.noteRequired };
  }

  const { error } = await supabase.rpc("review_beneficiary", {
    p_id: cleanId,
    p_status: cleanStatus,
    p_note: cleanNote,
  });

  if (error) {
    return { ok: false, error: formatRpcError(error, t.app.unexpectedError) };
  }

  revalidatePath("/applications");
  revalidatePath(`/applications/${cleanId}`);

  return { ok: true };
}

export interface AddAidRecordInput {
  beneficiaryId: string;
  date: string;
  aidType: string;
  description: string;
  amount: number | string;
}

export interface AddAidRecordResult {
  ok: boolean;
  record?: AidRecordItem;
  error?: string;
}

export async function addAidRecordAction(
  input: AddAidRecordInput
): Promise<AddAidRecordResult> {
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

  const { data: callerProfile } = await supabase
    .from("profiles")
    .select("id, full_name, role, is_active")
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

  const beneficiaryId = String(input.beneficiaryId ?? "").trim();
  const cleanDate = String(input.date ?? "").trim();
  const cleanAidType = String(input.aidType ?? "").trim();
  const cleanDescription = String(input.description ?? "").trim();
  const parsedAmount = Number(String(input.amount ?? "").trim());

  if (!beneficiaryId || !/^\d{4}-\d{2}-\d{2}$/.test(cleanDate) || !cleanAidType) {
    return { ok: false, error: t.app.requiredField };
  }
  if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
    return { ok: false, error: t.aidRecords.invalidAmount };
  }

  const { data: beneficiary } = await supabase
    .from("beneficiaries")
    .select("id, status")
    .eq("id", beneficiaryId)
    .maybeSingle();

  if (!beneficiary || beneficiary.status !== "approved") {
    return { ok: false, error: t.idCards.notApprovedBody };
  }

  const dateColumnCandidates = ["given_date", "aid_date", "date"] as const;
  let insertedRow: Record<string, unknown> | null = null;
  let lastError: { code?: string; message?: string } | null = null;

  for (const dateCol of dateColumnCandidates) {
    const { data, error } = await supabase
      .from("aid_records")
      .insert({
        beneficiary_id: beneficiaryId,
        aid_type: cleanAidType,
        description: cleanDescription || null,
        amount: parsedAmount,
        [dateCol]: cleanDate,
        given_by: String(user.id),
      })
      .select("*")
      .single();

    if (!error && data) {
      insertedRow = data as Record<string, unknown>;
      lastError = null;
      break;
    }

    lastError = error;
    const isMissingColumn =
      error?.code === "PGRST204" ||
      error?.code === "42703" ||
      String(error?.message ?? "").includes(dateCol);
    if (!isMissingColumn) {
      break;
    }
  }

  if (!insertedRow) {
    return {
      ok: false,
      error: lastError?.message || t.app.unexpectedError,
    };
  }

  revalidatePath(`/applications/${beneficiaryId}`);

  return {
    ok: true,
    record: {
      id: String(insertedRow.id),
      beneficiary_id: beneficiaryId,
      aid_type: String(insertedRow.aid_type ?? cleanAidType),
      description:
        insertedRow.description != null ? String(insertedRow.description) : null,
      amount: Number(insertedRow.amount ?? parsedAmount),
      date: String(
        insertedRow.given_date ??
          insertedRow.aid_date ??
          insertedRow.date ??
          cleanDate
      ),
      given_by: String(insertedRow.given_by ?? user.id),
      given_by_name: String(callerProfile.full_name ?? ""),
      created_at:
        insertedRow.created_at != null ? String(insertedRow.created_at) : undefined,
    },
  };
}

export interface AddApplicationRemarkResult {
  ok: boolean;
  remark?: ApplicationRemark;
  error?: string;
}

export async function addApplicationRemarkAction(input: {
  beneficiaryId: string;
  kind: ApplicationRemarkKind;
  remark: string;
}): Promise<AddApplicationRemarkResult> {
  const { t } = await getServerTranslations();
  const { supabase, error: authError } = await assertSuperAdmin(t);
  if (authError) return { ok: false, error: authError };

  const beneficiaryId = String(input.beneficiaryId ?? "").trim();
  const kind = input.kind;
  const cleanRemark = String(input.remark ?? "").trim();

  if (
    !beneficiaryId ||
    !cleanRemark ||
    (kind !== "entry_reason" &&
      kind !== "approval_reason" &&
      kind !== "note")
  ) {
    return { ok: false, error: t.app.requiredField };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: t.app.unexpectedError };
  }

  const [{ data: inserted, error: insertError }, { data: authorProfile }] =
    await Promise.all([
      supabase
        .from("application_remarks")
        .insert({
          beneficiary_id: beneficiaryId,
          kind,
          remark: cleanRemark,
          created_by: String(user.id),
        })
        .select("id, beneficiary_id, kind, remark, created_by, created_at")
        .single(),
      supabase
        .from("profiles")
        .select("full_name")
        .eq("id", user.id)
        .maybeSingle(),
    ]);

  if (insertError || !inserted) {
    return {
      ok: false,
      error: insertError?.message || t.app.unexpectedError,
    };
  }

  revalidatePath(`/applications/${beneficiaryId}`);

  return {
    ok: true,
    remark: {
      id: String(inserted.id),
      beneficiary_id: String(inserted.beneficiary_id),
      kind: String(inserted.kind) as ApplicationRemarkKind,
      remark: String(inserted.remark ?? cleanRemark),
      created_by: inserted.created_by ? String(inserted.created_by) : String(user.id),
      created_at: String(inserted.created_at ?? new Date().toISOString()),
      created_by_name: authorProfile?.full_name
        ? String(authorProfile.full_name)
        : null,
    },
  };
}
