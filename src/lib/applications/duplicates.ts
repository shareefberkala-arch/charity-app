import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  BeneficiaryStatus,
  DuplicateMatchItem,
  DuplicateMatchReason,
} from "@/types/database";

const DUPLICATE_SELECT = "id, full_name, place, status, id_number";

function escapeIlikeExact(value: string): string {
  return String(value ?? "")
    .trim()
    .replace(/[\\%_]/g, "\\$&");
}

export async function findDuplicateBeneficiaries(
  supabase: SupabaseClient,
  input: {
    fullName: string;
    dateOfBirth?: string | null;
    phone?: string | null;
    place?: string | null;
    excludeId?: string | null;
  }
): Promise<DuplicateMatchItem[]> {
  const cleanName = escapeIlikeExact(input.fullName);
  const cleanDob = String(input.dateOfBirth ?? "").trim();
  const cleanPhone = String(input.phone ?? "").trim();
  const cleanPlace = escapeIlikeExact(String(input.place ?? ""));
  const excludeId = input.excludeId ? String(input.excludeId).trim() : null;

  const runPhoneQuery = async () => {
    if (!cleanPhone) return [];
    let q = supabase
      .from("beneficiaries")
      .select(DUPLICATE_SELECT)
      .eq("phone", cleanPhone)
      .limit(5);
    if (excludeId) q = q.neq("id", excludeId);
    const { data } = await q;
    return data ?? [];
  };

  const runNameDobQuery = async () => {
    if (!cleanName || !cleanDob) return [];
    let q = supabase
      .from("beneficiaries")
      .select(DUPLICATE_SELECT)
      .ilike("full_name", cleanName)
      .eq("date_of_birth", cleanDob)
      .limit(5);
    if (excludeId) q = q.neq("id", excludeId);
    const { data } = await q;
    return data ?? [];
  };

  const runNamePlaceQuery = async () => {
    if (!cleanName || !cleanPlace) return [];
    let q = supabase
      .from("beneficiaries")
      .select(DUPLICATE_SELECT)
      .ilike("full_name", cleanName)
      .ilike("place", cleanPlace)
      .limit(5);
    if (excludeId) q = q.neq("id", excludeId);
    const { data } = await q;
    return data ?? [];
  };

  const [phoneMatches, nameDobMatches, namePlaceMatches] = await Promise.all([
    runPhoneQuery(),
    runNameDobQuery(),
    runNamePlaceQuery(),
  ]);

  const merged = new Map<string, DuplicateMatchItem>();

  const addMatches = (
    rows: Array<Record<string, unknown>>,
    reason: DuplicateMatchReason
  ) => {
    for (const row of rows) {
      const id = String(row.id ?? "");
      if (!id) continue;
      const existing = merged.get(id);
      if (existing) {
        if (!existing.reasons.includes(reason)) {
          existing.reasons.push(reason);
        }
      } else {
        merged.set(id, {
          id,
          full_name: String(row.full_name ?? ""),
          place: String(row.place ?? ""),
          status: String(row.status ?? "draft") as BeneficiaryStatus,
          id_number: row.id_number != null ? String(row.id_number) : null,
          reasons: [reason],
        });
      }
    }
  };

  addMatches(phoneMatches as Array<Record<string, unknown>>, "phone");
  addMatches(nameDobMatches as Array<Record<string, unknown>>, "name_dob");
  addMatches(namePlaceMatches as Array<Record<string, unknown>>, "name_place");

  return Array.from(merged.values());
}
