import {
  AuditLogsViewer,
  type AuditActorOption,
  type AuditLogFilters,
} from "@/components/audit/AuditLogsViewer";
import { parsePositiveInt } from "@/lib/applications/filters";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { AuditLogRow } from "@/types/database";

const PAGE_SIZE = 25;
const VALID_TABLES = new Set([
  "all",
  "beneficiaries",
  "profiles",
  "districts",
  "aid_records",
  "divisions",
  "units",
  "aid_types",
  "application_remarks",
]);
const VALID_ACTIONS = new Set(["all", "INSERT", "UPDATE", "DELETE"]);
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export default async function AuditLogsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const [, rawParams] = await Promise.all([
    requireRole(["super_admin"]),
    searchParams,
  ]);

  const rawTable = String(rawParams.table ?? "all").trim();
  const rawAction = String(rawParams.action ?? "all")
    .trim()
    .toUpperCase();
  const rawActor = String(rawParams.actor ?? "all").trim();
  const rawFrom = String(rawParams.from ?? "").trim();
  const rawTo = String(rawParams.to ?? "").trim();

  const filters: AuditLogFilters = {
    table: VALID_TABLES.has(rawTable) ? rawTable : "all",
    action: VALID_ACTIONS.has(rawAction) ? rawAction : "all",
    actor: UUID_REGEX.test(rawActor) ? rawActor : "all",
    from: DATE_REGEX.test(rawFrom) ? rawFrom : "",
    to: DATE_REGEX.test(rawTo) ? rawTo : "",
    page: parsePositiveInt(rawParams.page) ?? 1,
  };

  const fromIdx = (filters.page - 1) * PAGE_SIZE;
  const toIdx = fromIdx + PAGE_SIZE - 1;

  const supabase = await createClient();

  let query = supabase
    .from("audit_logs")
    .select("id, at, actor, action, table_name, record_id, old_data, new_data", {
      count: "exact",
    })
    .order("at", { ascending: false });

  if (filters.table !== "all") {
    query = query.eq("table_name", filters.table);
  }
  if (filters.action !== "all") {
    query = query.ilike("action", filters.action);
  }
  if (filters.actor !== "all") {
    query = query.eq("actor", filters.actor);
  }
  if (filters.from) {
    query = query.gte("at", `${filters.from}T00:00:00.000Z`);
  }
  if (filters.to) {
    query = query.lte("at", `${filters.to}T23:59:59.999Z`);
  }

  const [logsResult, profilesResult] = await Promise.all([
    query.range(fromIdx, toIdx),
    supabase
      .from("profiles")
      .select("id, full_name")
      .order("full_name", { ascending: true }),
  ]);

  const actorNames: Record<string, string> = {};
  const actorOptions: AuditActorOption[] = [];

  for (const p of profilesResult.data ?? []) {
    const id = String(p.id);
    const fullName = String(p.full_name ?? "");
    actorNames[id] = fullName;
    actorOptions.push({ id, full_name: fullName });
  }

  return (
    <AuditLogsViewer
      logs={(logsResult.data as AuditLogRow[]) ?? []}
      actorNames={actorNames}
      actorOptions={actorOptions}
      totalCount={logsResult.count ?? 0}
      pageSize={PAGE_SIZE}
      filters={filters}
    />
  );
}
