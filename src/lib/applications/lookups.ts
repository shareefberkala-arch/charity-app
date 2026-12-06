import type { SupabaseClient } from "@supabase/supabase-js";
import type { Locale } from "@/lib/i18n";
import type { AidType, Division, Unit } from "@/types/database";

export function getAidTypeDisplayName(
  aidType: Pick<AidType, "name" | "name_ml" | "name_kn">,
  locale: Locale
): string {
  if (locale === "ml") {
    const val = String(aidType.name_ml ?? "").trim();
    if (val) return val;
  }
  if (locale === "kn") {
    const val = String(aidType.name_kn ?? "").trim();
    if (val) return val;
  }
  return aidType.name;
}

export function buildAidTypeLabelMap(
  aidTypes: Pick<AidType, "name" | "name_ml" | "name_kn">[],
  locale: Locale
): Record<string, string> {
  const map: Record<string, string> = {};
  for (const item of aidTypes) {
    const key = String(item.name ?? "").trim();
    if (!key) continue;
    map[key.toLowerCase()] = getAidTypeDisplayName(item, locale);
  }
  return map;
}

export function resolveAidTypeLabel(
  rawName: string | null | undefined,
  labelMap: Record<string, string>
): string {
  const clean = String(rawName ?? "").trim();
  if (!clean) return "—";
  return labelMap[clean.toLowerCase()] ?? clean;
}

export async function loadDivisions(
  supabase: SupabaseClient
): Promise<Division[]> {
  const { data } = await supabase
    .from("divisions")
    .select("id, district_id, name, created_at")
    .order("name", { ascending: true });

  return (data ?? []).map((row) => ({
    id: Number(row.id),
    district_id: Number(row.district_id),
    name: String(row.name ?? ""),
    created_at: row.created_at ? String(row.created_at) : undefined,
  }));
}

export async function loadUnits(supabase: SupabaseClient): Promise<Unit[]> {
  const { data } = await supabase
    .from("units")
    .select("id, division_id, name, created_at")
    .order("name", { ascending: true });

  return (data ?? []).map((row) => ({
    id: Number(row.id),
    division_id: Number(row.division_id),
    name: String(row.name ?? ""),
    created_at: row.created_at ? String(row.created_at) : undefined,
  }));
}

export async function loadAidTypes(
  supabase: SupabaseClient,
  options: { activeOnly?: boolean } = {}
): Promise<AidType[]> {
  let query = supabase
    .from("aid_types")
    .select("id, name, name_ml, name_kn, is_active, sort_order, created_at")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (options.activeOnly) {
    query = query.eq("is_active", true);
  }

  const { data } = await query;

  return (data ?? []).map((row) => ({
    id: Number(row.id),
    name: String(row.name ?? ""),
    name_ml: row.name_ml != null ? String(row.name_ml) : null,
    name_kn: row.name_kn != null ? String(row.name_kn) : null,
    is_active: row.is_active !== false,
    sort_order: Number(row.sort_order ?? 0),
    created_at: row.created_at ? String(row.created_at) : undefined,
  }));
}

export async function loadEnteredByScopeIds(
  supabase: SupabaseClient,
  profileId: string,
  role: string
): Promise<{ adminIds: string[]; teamProfileIds: string[] }> {
  if (role === "super_admin") {
    const { data } = await supabase
      .from("profiles")
      .select("id")
      .eq("role", "super_admin");
    return {
      adminIds: (data ?? []).map((r) => String(r.id)),
      teamProfileIds: [],
    };
  }

  if (role === "team_leader") {
    const { data } = await supabase
      .from("profiles")
      .select("id")
      .or(`id.eq.${String(profileId)},leader_id.eq.${String(profileId)}`);
    return {
      adminIds: [],
      teamProfileIds: (data ?? []).map((r) => String(r.id)),
    };
  }

  return { adminIds: [], teamProfileIds: [] };
}
