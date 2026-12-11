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

export interface BulkImportEntry {
  divisionName: string;
  unitName: string | null;
}

export interface BulkImportResult extends ActionResult {
  createdDivisions?: number;
  createdUnits?: number;
  skipped?: number;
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

export async function createDivisionAction(
  districtId: number | string,
  name: string
): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const { supabase, error: authError } = await assertSuperAdmin(t);
  if (authError) return { ok: false, error: authError };

  const parsedDistrictId = parsePositiveInt(districtId);
  const cleanName = String(name ?? "").trim();

  if (!parsedDistrictId || !cleanName) {
    return { ok: false, error: t.app.requiredField };
  }

  const { data: existingRows } = await supabase
    .from("divisions")
    .select("id, name")
    .eq("district_id", parsedDistrictId);

  const duplicate = (existingRows ?? []).some(
    (r) => String(r.name ?? "").trim().toLowerCase() === cleanName.toLowerCase()
  );
  if (duplicate) {
    return { ok: false, error: t.divisionsPage.duplicateDivisionError };
  }

  const { error } = await supabase.from("divisions").insert({
    district_id: parsedDistrictId,
    name: cleanName,
  });

  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: t.divisionsPage.duplicateDivisionError };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/divisions");
  return { ok: true };
}

export async function renameDivisionAction(
  divisionId: number | string,
  name: string
): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const { supabase, error: authError } = await assertSuperAdmin(t);
  if (authError) return { ok: false, error: authError };

  const parsedId = parsePositiveInt(divisionId);
  const cleanName = String(name ?? "").trim();

  if (!parsedId || !cleanName) {
    return { ok: false, error: t.app.requiredField };
  }

  const { data: current } = await supabase
    .from("divisions")
    .select("id, district_id")
    .eq("id", parsedId)
    .maybeSingle();

  if (!current) {
    return { ok: false, error: t.app.unexpectedError };
  }

  const { data: siblings } = await supabase
    .from("divisions")
    .select("id, name")
    .eq("district_id", Number(current.district_id));

  const duplicate = (siblings ?? []).some(
    (r) =>
      Number(r.id) !== parsedId &&
      String(r.name ?? "").trim().toLowerCase() === cleanName.toLowerCase()
  );
  if (duplicate) {
    return { ok: false, error: t.divisionsPage.duplicateDivisionError };
  }

  const { error } = await supabase
    .from("divisions")
    .update({ name: cleanName })
    .eq("id", parsedId);

  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: t.divisionsPage.duplicateDivisionError };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/divisions");
  return { ok: true };
}

export async function deleteDivisionAction(
  divisionId: number | string
): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const { supabase, error: authError } = await assertSuperAdmin(t);
  if (authError) return { ok: false, error: authError };

  const parsedId = parsePositiveInt(divisionId);
  if (!parsedId) {
    return { ok: false, error: t.app.unexpectedError };
  }

  const [unitsCountRes, appsCountRes] = await Promise.all([
    supabase
      .from("units")
      .select("id", { count: "exact", head: true })
      .eq("division_id", parsedId),
    supabase
      .from("beneficiaries")
      .select("id", { count: "exact", head: true })
      .eq("division_id", parsedId),
  ]);

  if ((unitsCountRes.count ?? 0) > 0) {
    return {
      ok: false,
      error: t.divisionsPage.cannotDeleteDivisionWithUnits,
    };
  }
  if ((appsCountRes.count ?? 0) > 0) {
    return {
      ok: false,
      error: t.divisionsPage.cannotDeleteDivisionInUse,
    };
  }

  const { error } = await supabase
    .from("divisions")
    .delete()
    .eq("id", parsedId);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/divisions");
  return { ok: true };
}

export async function createUnitAction(
  divisionId: number | string,
  name: string
): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const { supabase, error: authError } = await assertSuperAdmin(t);
  if (authError) return { ok: false, error: authError };

  const parsedDivisionId = parsePositiveInt(divisionId);
  const cleanName = String(name ?? "").trim();

  if (!parsedDivisionId || !cleanName) {
    return { ok: false, error: t.app.requiredField };
  }

  const { data: existingRows } = await supabase
    .from("units")
    .select("id, name")
    .eq("division_id", parsedDivisionId);

  const duplicate = (existingRows ?? []).some(
    (r) => String(r.name ?? "").trim().toLowerCase() === cleanName.toLowerCase()
  );
  if (duplicate) {
    return { ok: false, error: t.divisionsPage.duplicateUnitError };
  }

  const { error } = await supabase.from("units").insert({
    division_id: parsedDivisionId,
    name: cleanName,
  });

  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: t.divisionsPage.duplicateUnitError };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/divisions");
  return { ok: true };
}

export async function renameUnitAction(
  unitId: number | string,
  name: string
): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const { supabase, error: authError } = await assertSuperAdmin(t);
  if (authError) return { ok: false, error: authError };

  const parsedId = parsePositiveInt(unitId);
  const cleanName = String(name ?? "").trim();

  if (!parsedId || !cleanName) {
    return { ok: false, error: t.app.requiredField };
  }

  const { data: current } = await supabase
    .from("units")
    .select("id, division_id")
    .eq("id", parsedId)
    .maybeSingle();

  if (!current) {
    return { ok: false, error: t.app.unexpectedError };
  }

  const { data: siblings } = await supabase
    .from("units")
    .select("id, name")
    .eq("division_id", Number(current.division_id));

  const duplicate = (siblings ?? []).some(
    (r) =>
      Number(r.id) !== parsedId &&
      String(r.name ?? "").trim().toLowerCase() === cleanName.toLowerCase()
  );
  if (duplicate) {
    return { ok: false, error: t.divisionsPage.duplicateUnitError };
  }

  const { error } = await supabase
    .from("units")
    .update({ name: cleanName })
    .eq("id", parsedId);

  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: t.divisionsPage.duplicateUnitError };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/divisions");
  return { ok: true };
}

export async function deleteUnitAction(
  unitId: number | string
): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const { supabase, error: authError } = await assertSuperAdmin(t);
  if (authError) return { ok: false, error: authError };

  const parsedId = parsePositiveInt(unitId);
  if (!parsedId) {
    return { ok: false, error: t.app.unexpectedError };
  }

  const { count } = await supabase
    .from("beneficiaries")
    .select("id", { count: "exact", head: true })
    .eq("unit_id", parsedId);

  if ((count ?? 0) > 0) {
    return {
      ok: false,
      error: t.divisionsPage.cannotDeleteUnitInUse,
    };
  }

  const { error } = await supabase.from("units").delete().eq("id", parsedId);
  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/divisions");
  return { ok: true };
}

export async function bulkImportDivisionsUnitsAction(
  districtId: number | string,
  entries: BulkImportEntry[]
): Promise<BulkImportResult> {
  const { t } = await getServerTranslations();
  const { supabase, error: authError } = await assertSuperAdmin(t);
  if (authError) return { ok: false, error: authError };

  const parsedDistrictId = parsePositiveInt(districtId);
  if (!parsedDistrictId) {
    return { ok: false, error: t.app.requiredField };
  }

  const { data: existingDivs } = await supabase
    .from("divisions")
    .select("id, name")
    .eq("district_id", parsedDistrictId);

  const divByLowerName = new Map<string, { id: number; name: string }>();
  const divisionIds: number[] = [];
  for (const d of existingDivs ?? []) {
    const id = Number(d.id);
    const name = String(d.name ?? "").trim();
    divByLowerName.set(name.toLowerCase(), { id, name });
    divisionIds.push(id);
  }

  const unitsByDivisionId = new Map<number, Set<string>>();
  if (divisionIds.length > 0) {
    const { data: existingUnits } = await supabase
      .from("units")
      .select("id, division_id, name")
      .in("division_id", divisionIds);

    for (const u of existingUnits ?? []) {
      const divId = Number(u.division_id);
      const set = unitsByDivisionId.get(divId) ?? new Set<string>();
      set.add(String(u.name ?? "").trim().toLowerCase());
      unitsByDivisionId.set(divId, set);
    }
  }

  let createdDivisions = 0;
  let createdUnits = 0;
  let skipped = 0;

  const uniqueNewDivisions = new Map<string, string>();
  const pendingPairs: Array<{ divLower: string; divDisplay: string; unitName: string | null }> =
    [];

  for (const rawEntry of entries) {
    const divName = String(rawEntry.divisionName ?? "").trim();
    const unitName = rawEntry.unitName ? String(rawEntry.unitName).trim() : null;
    if (!divName) {
      skipped++;
      continue;
    }
    const divLower = divName.toLowerCase();
    if (!divByLowerName.has(divLower) && !uniqueNewDivisions.has(divLower)) {
      uniqueNewDivisions.set(divLower, divName);
    }
    pendingPairs.push({ divLower, divDisplay: divName, unitName });
  }

  if (uniqueNewDivisions.size > 0) {
    const { data: insertedDivs, error: divInsertError } = await supabase
      .from("divisions")
      .insert(
        Array.from(uniqueNewDivisions.values()).map((name) => ({
          district_id: parsedDistrictId,
          name,
        }))
      )
      .select("id, name");

    if (divInsertError) {
      return { ok: false, error: divInsertError.message };
    }

    for (const d of insertedDivs ?? []) {
      const id = Number(d.id);
      const name = String(d.name ?? "").trim();
      divByLowerName.set(name.toLowerCase(), { id, name });
      createdDivisions++;
    }
  }

  const unitsToInsert: Array<{ division_id: number; name: string }> = [];
  for (const pair of pendingPairs) {
    const divInfo = divByLowerName.get(pair.divLower);
    if (!divInfo) {
      skipped++;
      continue;
    }
    if (!pair.unitName) {
      // Division-only line: counted if it created the division, skipped if duplicate division.
      if (!uniqueNewDivisions.has(pair.divLower)) {
        skipped++;
      }
      continue;
    }

    const existingSet = unitsByDivisionId.get(divInfo.id) ?? new Set<string>();
    const unitLower = pair.unitName.toLowerCase();
    if (existingSet.has(unitLower)) {
      skipped++;
      continue;
    }
    existingSet.add(unitLower);
    unitsByDivisionId.set(divInfo.id, existingSet);
    unitsToInsert.push({ division_id: divInfo.id, name: pair.unitName });
  }

  if (unitsToInsert.length > 0) {
    const { error: unitInsertError } = await supabase
      .from("units")
      .insert(unitsToInsert);

    if (unitInsertError) {
      return { ok: false, error: unitInsertError.message };
    }
    createdUnits = unitsToInsert.length;
  }

  revalidatePath("/divisions");
  return { ok: true, createdDivisions, createdUnits, skipped };
}
