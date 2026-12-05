import {
  ApprovedIdCardsList,
  type ApprovedCardListItem,
} from "@/components/id-cards/ApprovedIdCardsList";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import type { Beneficiary, District } from "@/types/database";

export default async function ApprovedIdCardsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requireRole(["super_admin"]);

  const params = await searchParams;
  const currentQuery = String(params.q ?? "").trim();

  const supabase = await createClient();

  const { data: districtRows } = await supabase
    .from("districts")
    .select("id, name, code");

  const districtMap = new Map<number, District>(
    ((districtRows as District[]) ?? []).map((d) => [Number(d.id), d])
  );

  let query = supabase
    .from("beneficiaries")
    .select("*")
    .eq("status", "approved")
    .order("created_at", { ascending: false });

  if (currentQuery) {
    const safeSearch = currentQuery.replace(/[,()%]/g, "").trim();
    if (safeSearch) {
      query = query.or(
        `id_number.ilike.%${safeSearch}%,full_name.ilike.%${safeSearch}%,phone.ilike.%${safeSearch}%`
      );
    }
  }

  const { data: rows } = await query;
  const approvedList = (rows as Beneficiary[]) ?? [];

  const items: ApprovedCardListItem[] = approvedList.map((row) => {
    const dist =
      row.district_id != null
        ? districtMap.get(Number(row.district_id)) ?? null
        : null;

    return {
      id: String(row.id),
      id_number: row.id_number ? String(row.id_number) : null,
      full_name: String(row.full_name ?? ""),
      phone: String(row.phone ?? ""),
      districtLabel: dist
        ? `${dist.name} (${dist.code})`
        : t.dashboard.notAssigned,
      approvalDate: row.approved_at ?? row.updated_at ?? row.created_at ?? null,
    };
  });

  return <ApprovedIdCardsList items={items} currentQuery={currentQuery} />;
}
