"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/lib/i18n";

export interface ActionResult {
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

export async function createDistrictAction(
  name: string,
  code: string
): Promise<ActionResult> {
  const { supabase, error: authError } = await assertSuperAdmin();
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
  id: string,
  name: string,
  code: string
): Promise<ActionResult> {
  const { supabase, error: authError } = await assertSuperAdmin();
  if (authError) return { ok: false, error: authError };

  const cleanName = name.trim();
  const cleanCode = code.trim().toUpperCase();

  if (!id || !cleanName) {
    return { ok: false, error: t.app.requiredField };
  }
  if (!/^[A-Z]{3}$/.test(cleanCode)) {
    return { ok: false, error: t.districts.codeValidation };
  }

  const { error } = await supabase
    .from("districts")
    .update({ name: cleanName, code: cleanCode })
    .eq("id", id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/districts");
  return { ok: true };
}
