import { DivisionsManager } from "@/components/divisions/DivisionsManager";
import { loadDivisions, loadUnits } from "@/lib/applications/lookups";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { District } from "@/types/database";

async function loadDivisionAndUnitCounts(
  supabase: Awaited<ReturnType<typeof createClient>>
): Promise<{
  divisionCounts: Record<number, number>;
  unitCounts: Record<number, number>;
}> {
  const divisionCounts: Record<number, number> = {};
  const unitCounts: Record<number, number> = {};

  const CHUNK = 1000;
  for (let offset = 0; offset < 25000; offset += CHUNK) {
    const { data, error } = await supabase
      .from("beneficiaries")
      .select("division_id, unit_id")
      .range(offset, offset + CHUNK - 1);

    if (error || !data || data.length === 0) break;

    for (const row of data) {
      if (row.division_id != null) {
        const divId = Number(row.division_id);
        if (Number.isInteger(divId) && divId > 0) {
          divisionCounts[divId] = (divisionCounts[divId] ?? 0) + 1;
        }
      }
      if (row.unit_id != null) {
        const unitId = Number(row.unit_id);
        if (Number.isInteger(unitId) && unitId > 0) {
          unitCounts[unitId] = (unitCounts[unitId] ?? 0) + 1;
        }
      }
    }

    if (data.length < CHUNK) break;
  }

  return { divisionCounts, unitCounts };
}

export default async function DivisionsPage() {
  await requireRole(["super_admin"]);

  const supabase = await createClient();
  const [districtsRes, divisions, units, counts] = await Promise.all([
    supabase
      .from("districts")
      .select("id, name, code, created_at")
      .order("name", { ascending: true }),
    loadDivisions(supabase),
    loadUnits(supabase),
    loadDivisionAndUnitCounts(supabase),
  ]);

  const districts = ((districtsRes.data as District[]) ?? []).map((d) => ({
    ...d,
    id: Number(d.id),
  }));

  return (
    <DivisionsManager
      districts={districts}
      initialDivisions={divisions}
      initialUnits={units}
      divisionCounts={counts.divisionCounts}
      unitCounts={counts.unitCounts}
    />
  );
}
