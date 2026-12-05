"use server";

import { revalidatePath } from "next/cache";
import { t } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";

export interface ApproveResult {
  ok: boolean;
  idNumber?: string | null;
  error?: string;
}

export interface ReviewResult {
  ok: boolean;
  error?: string;
}

async function assertSuperAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { supabase, error: t.app.unexpectedError };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "super_admin") {
    return { supabase, error: t.app.unexpectedError };
  }

  return { supabase, error: null };
}

function formatRpcError(error: {
  message?: string;
  details?: string | null;
  hint?: string | null;
}): string {
  const parts = [error.message, error.details, error.hint]
    .map((part) => String(part ?? "").trim())
    .filter(Boolean);
  return parts.length > 0 ? parts.join(" — ") : t.app.unexpectedError;
}

export async function approveBeneficiaryAction(
  beneficiaryId: string
): Promise<ApproveResult> {
  const { supabase, error: authError } = await assertSuperAdmin();
  if (authError) return { ok: false, error: authError };

  const cleanId = String(beneficiaryId ?? "").trim();
  if (!cleanId) {
    return { ok: false, error: t.app.unexpectedError };
  }

  const { data, error } = await supabase.rpc("approve_beneficiary", {
    p_id: cleanId,
  });

  if (error) {
    return { ok: false, error: formatRpcError(error) };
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
  const { supabase, error: authError } = await assertSuperAdmin();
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
    return { ok: false, error: formatRpcError(error) };
  }

  revalidatePath("/applications");
  revalidatePath(`/applications/${cleanId}`);

  return { ok: true };
}
