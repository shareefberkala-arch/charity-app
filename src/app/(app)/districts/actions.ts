"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { type Translations } from "@/lib/i18n";
import { getServerTranslations } from "@/lib/i18n/server";
import { checkLicenseActiveForAction } from "@/lib/license/server";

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

export async function createDistrictAction(
  name: string,
  code: string
): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const { supabase, error: authError } = await assertSuperAdmin(t);
  if (authError) return { ok: false, error: authError };

  const cleanName = name.trim();
  const cleanCode = code.trim().toUpperCase();

  if (!cleanName) {
    return { ok: false, error: t.app.requiredField };
  }
  if (!/^[A-Z]{3}$/.test(cleanCode)) {
    return { ok: false, error: t.districts.codeValidation };
  }

  const { error } = await supabase.from("districts").insert({
    name: cleanName,
    code: cleanCode,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/districts");
  return { ok: true };
}

export async function updateDistrictAction(
  id: number | string,
  name: string,
  code: string
): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const { supabase, error: authError } = await assertSuperAdmin(t);
  if (authError) return { ok: false, error: authError };

  const rawId = String(id ?? "").trim();
  const parsedId = Number(rawId);
  const cleanName = String(name ?? "").trim();
  const cleanCode = String(code ?? "").trim().toUpperCase();

  if (!rawId || !Number.isInteger(parsedId) || parsedId <= 0 || !cleanName) {
    return { ok: false, error: t.app.requiredField };
  }
  if (!/^[A-Z]{3}$/.test(cleanCode)) {
    return { ok: false, error: t.districts.codeValidation };
  }

  const { error } = await supabase
    .from("districts")
    .update({ name: cleanName, code: cleanCode })
    .eq("id", parsedId);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/districts");
  return { ok: true };
}
