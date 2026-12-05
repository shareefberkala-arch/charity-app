import type { BeneficiaryStatus, UserRole } from "@/types/database";

export const APPLICATIONS_PAGE_SIZE = 25;

export type BeneficiarySortOption =
  | "newest"
  | "oldest"
  | "name_asc"
  | "name_desc"
  | "status_asc"
  | "id_asc"
  | "id_desc";

export interface BeneficiaryListFilters {
  status: string;
  district: string;
  team: string;
  aidType: string;
  from: string;
  to: string;
  q: string;
  sort: BeneficiarySortOption;
  page: number;
}

export interface FilterTeamOption {
  id: string;
  label: string;
}

const VALID_STATUSES: ReadonlySet<string> = new Set([
  "all",
  "draft",
  "submitted",
  "approved",
  "rejected",
  "returned",
]);

const VALID_SORTS: ReadonlySet<string> = new Set([
  "newest",
  "oldest",
  "name_asc",
  "name_desc",
  "status_asc",
  "id_asc",
  "id_desc",
]);

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function parsePositiveInt(value: unknown): number | null {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed <= 0) return null;
  return parsed;
}

export function parseBeneficiaryFilters(
  raw: Record<string, string | undefined>,
  options: { defaultStatus: string; fixedStatus?: string }
): BeneficiaryListFilters {
  const rawStatus = options.fixedStatus
    ? options.fixedStatus
    : String(raw.status ?? options.defaultStatus).trim();
  const status = VALID_STATUSES.has(rawStatus)
    ? rawStatus
    : options.defaultStatus;

  const parsedDistrict = parsePositiveInt(raw.district);
  const district = parsedDistrict ? String(parsedDistrict) : "all";

  const rawTeam = String(raw.team ?? "").trim();
  const team = UUID_REGEX.test(rawTeam) ? rawTeam : "all";

  const rawAidType = String(raw.aidType ?? "").trim();
  const aidType = rawAidType && rawAidType !== "all" ? rawAidType : "all";

  const rawFrom = String(raw.from ?? "").trim();
  const from = DATE_REGEX.test(rawFrom) ? rawFrom : "";

  const rawTo = String(raw.to ?? "").trim();
  const to = DATE_REGEX.test(rawTo) ? rawTo : "";

  const q = String(raw.q ?? "").trim();

  const rawSort = String(raw.sort ?? "newest").trim();
  const sort: BeneficiarySortOption = VALID_SORTS.has(rawSort)
    ? (rawSort as BeneficiarySortOption)
    : "newest";

  const page = parsePositiveInt(raw.page) ?? 1;

  return { status, district, team, aidType, from, to, q, sort, page };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function applyBeneficiaryFilters<T extends Record<string, any>>(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  query: any,
  filters: BeneficiaryListFilters,
  role: UserRole
) {
  let next = query;

  if (filters.status !== "all") {
    next = next.eq("status", filters.status as BeneficiaryStatus);
  }

  if (role === "super_admin" && filters.district !== "all") {
    const distId = parsePositiveInt(filters.district);
    if (distId) {
      next = next.eq("district_id", distId);
    }
  }

  if (filters.team !== "all" && UUID_REGEX.test(filters.team)) {
    if (role === "super_admin") {
      next = next.eq("team_leader_id", filters.team);
    } else if (role === "team_leader") {
      next = next.eq("created_by", filters.team);
    }
  }

  if (filters.aidType !== "all") {
    const safeAid = filters.aidType.replace(/[,()%]/g, "").trim();
    if (safeAid) {
      next = next.ilike("aid_type", safeAid);
    }
  }

  if (filters.from) {
    next = next.gte("created_at", `${filters.from}T00:00:00.000Z`);
  }

  if (filters.to) {
    next = next.lte("created_at", `${filters.to}T23:59:59.999Z`);
  }

  if (filters.q) {
    const safeSearch = filters.q.replace(/[,()%]/g, "").trim();
    if (safeSearch) {
      next = next.or(
        `full_name.ilike.%${safeSearch}%,phone.ilike.%${safeSearch}%,id_number.ilike.%${safeSearch}%`
      );
    }
  }

  switch (filters.sort) {
    case "oldest":
      next = next.order("created_at", { ascending: true });
      break;
    case "name_asc":
      next = next.order("full_name", { ascending: true });
      break;
    case "name_desc":
      next = next.order("full_name", { ascending: false });
      break;
    case "status_asc":
      next = next
        .order("status", { ascending: true })
        .order("created_at", { ascending: false });
      break;
    case "id_asc":
      next = next.order("id_number", { ascending: true, nullsFirst: false });
      break;
    case "id_desc":
      next = next.order("id_number", { ascending: false, nullsFirst: false });
      break;
    case "newest":
    default:
      next = next.order("created_at", { ascending: false });
      break;
  }

  return next as T;
}

export function buildFilterQueryString(
  filters: Partial<BeneficiaryListFilters>,
  options: { includeStatus?: boolean; includePage?: boolean } = {}
): string {
  const params = new URLSearchParams();

  if (options.includeStatus !== false && filters.status) {
    params.set("status", filters.status);
  }
  if (filters.district && filters.district !== "all") {
    params.set("district", filters.district);
  }
  if (filters.team && filters.team !== "all") {
    params.set("team", filters.team);
  }
  if (filters.aidType && filters.aidType !== "all") {
    params.set("aidType", filters.aidType);
  }
  if (filters.from) {
    params.set("from", filters.from);
  }
  if (filters.to) {
    params.set("to", filters.to);
  }
  if (filters.q && String(filters.q).trim()) {
    params.set("q", String(filters.q).trim());
  }
  if (filters.sort && filters.sort !== "newest") {
    params.set("sort", filters.sort);
  }
  if (options.includePage !== false && filters.page && filters.page > 1) {
    params.set("page", String(filters.page));
  }

  return params.toString();
}
