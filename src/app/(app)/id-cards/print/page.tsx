import { unstable_noStore as noStore } from "next/cache";
import { BulkCardsPrintView } from "@/components/id-cards/BulkCardsPrintView";
import { requireRole } from "@/lib/auth/session";
import { normalizeCardStatus } from "@/lib/cards/lifecycle";
import { buildCardRenderList } from "@/lib/cards/loadCards";
import { createClient } from "@/lib/supabase/server";
import type { Beneficiary } from "@/types/database";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const CARD_BENEFICIARY_SELECT =
  "id, status, verify_token, card_status, card_valid_until, id_number, full_name, district_id, division_id, unit_id, team_leader_id, photo_path, approved_at, updated_at, created_at";

const MAX_BATCH = 20;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function BulkPrintIdCardsPage({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string }>;
}) {
  noStore();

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
    return (
      <BulkCardsPrintView
        cards={[]}
        wasTruncated={false}
        skippedCancelledCount={0}
      />
    );
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from("beneficiaries")
    .select(CARD_BENEFICIARY_SELECT)
    .in("id", batchIds)
    .eq("status", "approved");

  const byId = new Map<string, Beneficiary>(
    ((data as Beneficiary[]) ?? []).map((b) => [String(b.id), b])
  );

  // Preserve requested selection order and skip unapproved/missing entries.
  const orderedAll = batchIds
    .map((id) => byId.get(id))
    .filter((b): b is Beneficiary => Boolean(b && b.verify_token));

  // Never bulk-print cancelled cards.
  const printable = orderedAll.filter(
    (b) => normalizeCardStatus(b.card_status) !== "cancelled"
  );
  const skippedCancelledCount = orderedAll.length - printable.length;

  const cards = await buildCardRenderList(supabase, printable);

  return (
    <BulkCardsPrintView
      cards={cards}
      wasTruncated={wasTruncated}
      skippedCancelledCount={skippedCancelledCount}
    />
  );
}
