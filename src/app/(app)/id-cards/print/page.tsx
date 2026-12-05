import { BulkCardsPrintView } from "@/components/id-cards/BulkCardsPrintView";
import { requireRole } from "@/lib/auth/session";
import { buildCardRenderList } from "@/lib/cards/loadCards";
import { createClient } from "@/lib/supabase/server";
import type { Beneficiary } from "@/types/database";

const MAX_BATCH = 20;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function BulkPrintIdCardsPage({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string }>;
}) {
  const [, params] = await Promise.all([
    requireRole(["super_admin"]),
    searchParams,
  ]);

  const rawIds = String(params.ids ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => UUID_REGEX.test(s));

  const uniqueIds = Array.from(new Set(rawIds));
  const wasTruncated = uniqueIds.length > MAX_BATCH;
  const batchIds = uniqueIds.slice(0, MAX_BATCH);

  if (batchIds.length === 0) {
    return <BulkCardsPrintView cards={[]} wasTruncated={false} />;
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from("beneficiaries")
    .select("*")
    .in("id", batchIds)
    .eq("status", "approved");

  const byId = new Map<string, Beneficiary>(
    ((data as Beneficiary[]) ?? []).map((b) => [String(b.id), b])
  );

  // Preserve requested selection order and skip any unapproved/missing entries.
  const ordered = batchIds
    .map((id) => byId.get(id))
    .filter((b): b is Beneficiary => Boolean(b && b.verify_token));

  const cards = await buildCardRenderList(supabase, ordered);

  return <BulkCardsPrintView cards={cards} wasTruncated={wasTruncated} />;
}
