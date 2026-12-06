import {
  VALID_CARD_STATE_FILTERS,
  addDaysIsoUtc,
  getTodayIsoUtc,
  type CardStateFilterOption,
} from "@/lib/cards/lifecycle";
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

export type EnteredByFilterOption = "all" | "admin" | "team";

export interface BeneficiaryListFilters {
  status: string;
  cardState: CardStateFilterOption;
  district: string;
  division: string;
  unit: string;
  team: string;
  aidType: string;
  enteredBy: EnteredByFilterOption;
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

const VALID_ENTERED_BY: ReadonlySet<string> = new Set([
  "all",
  "admin",
  "team",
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

  const rawCardState = String(raw.cardState ?? "all").trim();
  const cardState: CardStateFilterOption = VALID_CARD_STATE_FILTERS.has(
    rawCardState
  )
    ? (rawCardState as CardStateFilterOption)
    : "all";

  const parsedDistrict = parsePositiveInt(raw.district);
  const district = parsedDistrict ? String(parsedDistrict) : "all";

  const parsedDivision = parsePositiveInt(raw.division);
  const division = parsedDivision ? String(parsedDivision) : "all";

  const parsedUnit = parsePositiveInt(raw.unit);
  const unit = parsedUnit ? String(parsedUnit) : "all";

  const rawTeam = String(raw.team ?? "").trim();
  const team = UUID_REGEX.test(rawTeam) ? rawTeam : "all";

  const rawAidType = String(raw.aidType ?? "").trim();
  const aidType = rawAidType && rawAidType !== "all" ? rawAidType : "all";

  const rawEnteredBy = String(raw.enteredBy ?? "all").trim();
  const enteredBy: EnteredByFilterOption = VALID_ENTERED_BY.has(rawEnteredBy)
    ? (rawEnteredBy as EnteredByFilterOption)
    : "all";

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

  return {
    status,
    cardState,
    district,
    division,
    unit,
    team,
    aidType,
    enteredBy,
    from,
    to,
    q,
    sort,
    page,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function applyBeneficiaryFilters<T extends Record<string, any>>(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  query: any,
  filters: BeneficiaryListFilters,
  role: UserRole,
  scopeOptions: { adminIds?: string[]; teamProfileIds?: string[] } = {}
) {
  let next = query;

  if (filters.status !== "all") {
    next = next.eq("status", filters.status as BeneficiaryStatus);
  }

  if (filters.cardState && filters.cardState !== "all") {
    const todayIso = getTodayIsoUtc();
    const in30DaysIso = addDaysIsoUtc(30);

    if (filters.cardState === "cancelled") {
      next = next.eq("card_status", "cancelled");
    } else if (filters.cardState === "expired") {
      next = next
        .eq("card_status", "active")
        .lt("card_valid_until", todayIso);
    } else if (filters.cardState === "expiring_soon") {
      next = next
        .eq("card_status", "active")
        .gte("card_valid_until", todayIso)
        .lte("card_valid_until", in30DaysIso);
    } else if (filters.cardState === "active") {
      next = next
        .eq("card_status", "active")
        .or(`card_valid_until.is.null,card_valid_until.gte.${todayIso}`);
    }
  }

  if (role === "super_admin" && filters.district !== "all") {
    const distId = parsePositiveInt(filters.district);
    if (distId) {
      next = next.eq("district_id", distId);
    }
  }

  if (filters.division !== "all") {
    const divId = parsePositiveInt(filters.division);
    if (divId) {
      next = next.eq("division_id", divId);
    }
  }

  if (filters.unit !== "all") {
    const unitId = parsePositiveInt(filters.unit);
    if (unitId) {
      next = next.eq("unit_id", unitId);
    }
  }

  if (filters.team !== "all" && UUID_REGEX.test(filters.team)) {
    if (role === "super_admin") {
      next = next.eq("team_leader_id", filters.team);
    } else if (role === "team_leader") {
      next = next.eq("created_by", filters.team);
    }
  }

  if (filters.enteredBy === "admin") {
    if (role === "super_admin") {
      const adminIds = (scopeOptions.adminIds ?? []).filter((id) =>
        UUID_REGEX.test(id)
      );
      if (adminIds.length > 0) {
        next = next.in("created_by", adminIds);
      } else {
        next = next.eq("created_by", "00000000-0000-0000-0000-000000000000");
      }
    } else if (role === "team_leader") {
      const teamIds = (scopeOptions.teamProfileIds ?? []).filter((id) =>
        UUID_REGEX.test(id)
      );
      if (teamIds.length > 0) {
        next = next.not("created_by", "in", `(${teamIds.join(",")})`);
      }
    }
  } else if (filters.enteredBy === "team") {
    if (role === "super_admin") {
      const adminIds = (scopeOptions.adminIds ?? []).filter((id) =>
        UUID_REGEX.test(id)
      );
      if (adminIds.length > 0) {
        next = next.not("created_by", "in", `(${adminIds.join(",")})`);
      }
    } else if (role === "team_leader") {
      const teamIds = (scopeOptions.teamProfileIds ?? []).filter((id) =>
        UUID_REGEX.test(id)
      );
      if (teamIds.length > 0) {
        next = next.in("created_by", teamIds);
      } else {
        next = next.eq("created_by", "00000000-0000-0000-0000-000000000000");
      }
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
  if (filters.cardState && filters.cardState !== "all") {
    params.set("cardState", filters.cardState);
  }
  if (filters.district && filters.district !== "all") {
    params.set("district", filters.district);
  }
  if (filters.division && filters.division !== "all") {
    params.set("division", filters.division);
  }
  if (filters.unit && filters.unit !== "all") {
    params.set("unit", filters.unit);
  }
  if (filters.team && filters.team !== "all") {
    params.set("team", filters.team);
  }
  if (filters.aidType && filters.aidType !== "all") {
    params.set("aidType", filters.aidType);
  }
  if (filters.enteredBy && filters.enteredBy !== "all") {
    params.set("enteredBy", filters.enteredBy);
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
