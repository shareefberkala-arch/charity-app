import { DistrictsManager } from "@/components/districts/DistrictsManager";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { District } from "@/types/database";

export default async function DistrictsPage() {
  await requireRole(["super_admin"]);

  const supabase = await createClient();
  const { data: districts } = await supabase
    .from("districts")
    .select("id, name, code, created_at")
    .order("name", { ascending: true });

  return <DistrictsManager initialDistricts={(districts as District[]) ?? []} />;
}
