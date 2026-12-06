import { AidTypesManager } from "@/components/aid-types/AidTypesManager";
import { loadAidTypes } from "@/lib/applications/lookups";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

async function loadAidTypeUsageCounts(
  supabase: Awaited<ReturnType<typeof createClient>>
): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  const CHUNK = 1000;

  for (let offset = 0; offset < 25000; offset += CHUNK) {
    const { data, error } = await supabase
      .from("beneficiaries")
      .select("aid_type")
      .not("aid_type", "is", null)
      .range(offset, offset + CHUNK - 1);

    if (error || !data || data.length === 0) break;

    for (const row of data) {
      const key = String(row.aid_type ?? "").trim().toLowerCase();
      if (key) {
        counts[key] = (counts[key] ?? 0) + 1;
      }
    }

    if (data.length < CHUNK) break;
  }

  return counts;
}

export default async function AidTypesPage() {
  await requireRole(["super_admin"]);

  const supabase = await createClient();
  const [aidTypes, usageCounts] = await Promise.all([
    loadAidTypes(supabase, { activeOnly: false }),
    loadAidTypeUsageCounts(supabase),
  ]);

  return (
    <AidTypesManager initialAidTypes={aidTypes} usageCounts={usageCounts} />
  );
}
