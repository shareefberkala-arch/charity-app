"use server";

import { revalidatePath } from "next/cache";
import { parsePositiveInt } from "@/lib/applications/filters";
import type { Translations } from "@/lib/i18n";
import { getServerTranslations } from "@/lib/i18n/server";
import { checkLicenseActiveForAction } from "@/lib/license/server";
import { createClient } from "@/lib/supabase/server";

export interface ActionResult {
  ok: boolean;
  error?: string;
}

async function assertSuperAdmin(t: Translations) {
  const supabase = await createClient();
  const licenseError = await checkLicenseActiveForAction(
    t.activation.lockedActionError,
    t.activation.temporaryTitle
  );
  if (licenseError) {
    return { supabase, error: licenseError };
  }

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

export async function createAidTypeAction(input: {
  name: string;
  nameMl?: string;
  nameKn?: string;
  sortOrder?: number | string;
  isActive?: boolean;
}): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const { supabase, error: authError } = await assertSuperAdmin(t);
  if (authError) return { ok: false, error: authError };

  const cleanName = String(input.name ?? "").trim();
  const cleanMl = String(input.nameMl ?? "").trim();
  const cleanKn = String(input.nameKn ?? "").trim();
  const parsedSort = Number(input.sortOrder ?? 0);
  const sortOrder = Number.isFinite(parsedSort) ? Math.trunc(parsedSort) : 0;

  if (!cleanName) {
    return { ok: false, error: t.app.requiredField };
  }

  const { data: existingRows } = await supabase
    .from("aid_types")
    .select("id, name");

  const duplicate = (existingRows ?? []).some(
    (r) => String(r.name ?? "").trim().toLowerCase() === cleanName.toLowerCase()
  );
  if (duplicate) {
    return { ok: false, error: t.aidTypesPage.duplicateNameError };
  }

  const { error } = await supabase.from("aid_types").insert({
    name: cleanName,
    name_ml: cleanMl || null,
    name_kn: cleanKn || null,
    sort_order: sortOrder,
    is_active: input.isActive !== false,
  });

  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: t.aidTypesPage.duplicateNameError };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/aid-types");
  return { ok: true };
}

export async function updateAidTypeAction(input: {
  id: number | string;
  name: string;
  nameMl?: string | null;
  nameKn?: string | null;
  sortOrder?: number | string;
  isActive?: boolean;
}): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const { supabase, error: authError } = await assertSuperAdmin(t);
  if (authError) return { ok: false, error: authError };

  const parsedId = parsePositiveInt(input.id);
  const cleanName = String(input.name ?? "").trim();
  const cleanMl = String(input.nameMl ?? "").trim();
  const cleanKn = String(input.nameKn ?? "").trim();
  const parsedSort = Number(input.sortOrder ?? 0);
  const sortOrder = Number.isFinite(parsedSort) ? Math.trunc(parsedSort) : 0;

  if (!parsedId || !cleanName) {
    return { ok: false, error: t.app.requiredField };
  }

  const { data: existingRows } = await supabase
    .from("aid_types")
    .select("id, name");

  const duplicate = (existingRows ?? []).some(
    (r) =>
      Number(r.id) !== parsedId &&
      String(r.name ?? "").trim().toLowerCase() === cleanName.toLowerCase()
  );
  if (duplicate) {
    return { ok: false, error: t.aidTypesPage.duplicateNameError };
  }

  const { error } = await supabase
    .from("aid_types")
    .update({
      name: cleanName,
      name_ml: cleanMl || null,
      name_kn: cleanKn || null,
      sort_order: sortOrder,
      ...(input.isActive !== undefined ? { is_active: Boolean(input.isActive) } : {}),
    })
    .eq("id", parsedId);

  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: t.aidTypesPage.duplicateNameError };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/aid-types");
  return { ok: true };
}

export async function toggleAidTypeActiveAction(
  id: number | string,
  nextActive: boolean
): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const { supabase, error: authError } = await assertSuperAdmin(t);
  if (authError) return { ok: false, error: authError };

  const parsedId = parsePositiveInt(id);
  if (!parsedId) {
    return { ok: false, error: t.app.unexpectedError };
  }

  const { error } = await supabase
    .from("aid_types")
    .update({ is_active: Boolean(nextActive) })
    .eq("id", parsedId);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/aid-types");
  return { ok: true };
}
