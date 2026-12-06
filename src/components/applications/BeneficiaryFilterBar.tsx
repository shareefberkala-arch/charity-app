"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Download, Search } from "lucide-react";
import { useI18n } from "@/components/i18n/I18nProvider";
import {
  buildFilterQueryString,
  parsePositiveInt,
  type BeneficiaryListFilters,
  type BeneficiarySortOption,
  type EnteredByFilterOption,
  type FilterTeamOption,
} from "@/lib/applications/filters";
import type { CardStateFilterOption } from "@/lib/cards/lifecycle";
import { formatNumber } from "@/lib/i18n";
import type {
  BeneficiaryStatus,
  District,
  Division,
  Unit,
  UserRole,
} from "@/types/database";

export interface AidTypeFilterOption {
  value: string;
  label: string;
}

interface BeneficiaryFilterBarProps {
  basePath: string;
  role: UserRole;
  filters: BeneficiaryListFilters;
  districts?: District[];
  divisions?: Division[];
  units?: Unit[];
  fixedDistrictId?: number | null;
  teamOptions?: FilterTeamOption[];
  aidTypes: AidTypeFilterOption[];
  totalCount?: number;
  showStatusFilter?: boolean;
  showCardStateFilter?: boolean;
  defaultStatus?: string;
  includeIdSort?: boolean;
}

const STATUS_OPTIONS: Array<BeneficiaryStatus | "all"> = [
  "submitted",
  "returned",
  "approved",
  "rejected",
  "draft",
  "all",
];

export function BeneficiaryFilterBar({
  basePath,
  role,
  filters,
  districts = [],
  divisions = [],
  units = [],
  fixedDistrictId = null,
  teamOptions = [],
  aidTypes,
  totalCount,
  showStatusFilter = true,
  showCardStateFilter = false,
  defaultStatus = "submitted",
  includeIdSort = false,
}: BeneficiaryFilterBarProps) {
  const router = useRouter();
  const { locale, t } = useI18n();
  const [searchInput, setSearchInput] = useState(filters.q);
  const [fromDate, setFromDate] = useState(filters.from);
  const [toDate, setToDate] = useState(filters.to);

  const canExport = role === "super_admin" || role === "team_leader";
  const showDistrict = role === "super_admin";
  const showHierarchyAndEnteredBy =
    role === "super_admin" || role === "team_leader";
  const showTeam = role === "super_admin" || role === "team_leader";

  const activeDistrictId =
    role === "super_admin"
      ? parsePositiveInt(filters.district)
      : parsePositiveInt(fixedDistrictId);

  const availableDivisions = useMemo(() => {
    if (!activeDistrictId) return [];
    return divisions.filter((d) => Number(d.district_id) === activeDistrictId);
  }, [divisions, activeDistrictId]);

  const activeDivisionId = parsePositiveInt(filters.division);
  const availableUnits = useMemo(() => {
    if (!activeDivisionId) return [];
    return units.filter((u) => Number(u.division_id) === activeDivisionId);
  }, [units, activeDivisionId]);

  function applyAndNavigate(overrides: Partial<BeneficiaryListFilters>) {
    const next: BeneficiaryListFilters = {
      ...filters,
      q: searchInput,
      from: fromDate,
      to: toDate,
      page: 1,
      ...overrides,
    };

    const qs = buildFilterQueryString(next, {
      includeStatus: showStatusFilter,
      includePage: true,
    });
    router.push(qs ? `${basePath}?${qs}` : basePath);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    applyAndNavigate({ page: 1 });
  }

  function handleReset() {
    setSearchInput("");
    setFromDate("");
    setToDate("");
    const target = showStatusFilter
      ? `${basePath}?status=${defaultStatus}`
      : basePath;
    router.push(target);
  }

  const exportQuery = buildFilterQueryString(
    {
      ...filters,
      q: searchInput,
      from: fromDate,
      to: toDate,
    },
    { includeStatus: true, includePage: false }
  );
  const exportHref = exportQuery
    ? `/api/export/beneficiaries?${exportQuery}`
    : "/api/export/beneficiaries";

  const hasActiveFilters =
    Boolean(filters.q) ||
    filters.cardState !== "all" ||
    filters.district !== "all" ||
    filters.division !== "all" ||
    filters.unit !== "all" ||
    filters.team !== "all" ||
    filters.aidType !== "all" ||
    filters.enteredBy !== "all" ||
    Boolean(filters.from) ||
    Boolean(filters.to) ||
    filters.sort !== "newest";

  return (
    <div className="space-y-3">
      {showStatusFilter && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {STATUS_OPTIONS.map((status) => {
            const active = filters.status === status;
            const label =
              status === "all"
                ? t.applications.allStatuses
                : t.applications.statuses[status];

            return (
              <button
                key={status}
                type="button"
                onClick={() => applyAndNavigate({ status, page: 1 })}
                className={`min-h-10 shrink-0 rounded-full border px-3.5 text-xs font-semibold transition ${
                  active
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {/* Search */}
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t.filters.searchPlaceholder}
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          {/* Card State (ID cards list) */}
          {showCardStateFilter && (
            <select
              aria-label={t.filters.cardStateLabel}
              value={filters.cardState}
              onChange={(e) =>
                applyAndNavigate({
                  cardState: e.target.value as CardStateFilterOption,
                  page: 1,
                })
              }
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
            >
              <option value="all">{t.filters.cardStateAll}</option>
              <option value="active">{t.filters.cardStateActive}</option>
              <option value="expiring_soon">
                {t.filters.cardStateExpiringSoon}
              </option>
              <option value="expired">{t.filters.cardStateExpired}</option>
              <option value="cancelled">{t.filters.cardStateCancelled}</option>
            </select>
          )}

          {/* Aid Type */}
          <select
            aria-label={t.filters.aidTypeLabel}
            value={filters.aidType}
            onChange={(e) =>
              applyAndNavigate({ aidType: e.target.value, page: 1 })
            }
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
          >
            <option value="all">{t.filters.allAidTypes}</option>
            {aidTypes.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {/* Sort */}
          <select
            aria-label={t.filters.sortLabel}
            value={filters.sort}
            onChange={(e) =>
              applyAndNavigate({
                sort: e.target.value as BeneficiarySortOption,
                page: 1,
              })
            }
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
          >
            <option value="newest">{t.filters.sortNewest}</option>
            <option value="oldest">{t.filters.sortOldest}</option>
            <option value="name_asc">{t.filters.sortNameAsc}</option>
            <option value="name_desc">{t.filters.sortNameDesc}</option>
            {showStatusFilter && (
              <option value="status_asc">{t.filters.sortStatusAsc}</option>
            )}
            {includeIdSort && (
              <>
                <option value="id_asc">{t.filters.sortIdAsc}</option>
                <option value="id_desc">{t.filters.sortIdDesc}</option>
              </>
            )}
          </select>

          {/* District (super_admin) */}
          {showDistrict && (
            <select
              aria-label={t.adminReview.filterDistrictLabel}
              value={filters.district}
              onChange={(e) =>
                applyAndNavigate({
                  district: e.target.value,
                  division: "all",
                  unit: "all",
                  page: 1,
                })
              }
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
            >
              <option value="all">{t.filters.allDistricts}</option>
              {districts.map((d) => (
                <option key={d.id} value={String(d.id)}>
                  {d.name} ({d.code})
                </option>
              ))}
            </select>
          )}

          {/* Division (dependent on district) */}
          {showHierarchyAndEnteredBy && (
            <select
              aria-label={t.filters.divisionLabel}
              disabled={!activeDistrictId}
              value={filters.division}
              onChange={(e) =>
                applyAndNavigate({
                  division: e.target.value,
                  unit: "all",
                  page: 1,
                })
              }
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="all">{t.filters.allDivisions}</option>
              {availableDivisions.map((d) => (
                <option key={d.id} value={String(d.id)}>
                  {d.name}
                </option>
              ))}
            </select>
          )}

          {/* Unit (dependent on division) */}
          {showHierarchyAndEnteredBy && (
            <select
              aria-label={t.filters.unitLabel}
              disabled={!activeDivisionId}
              value={filters.unit}
              onChange={(e) =>
                applyAndNavigate({ unit: e.target.value, page: 1 })
              }
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="all">{t.filters.allUnits}</option>
              {availableUnits.map((u) => (
                <option key={u.id} value={String(u.id)}>
                  {u.name}
                </option>
              ))}
            </select>
          )}

          {/* Team (super_admin & team_leader) */}
          {showTeam && (
            <select
              aria-label={
                role === "super_admin"
                  ? t.filters.teamLabel
                  : t.filters.teamMemberLabel
              }
              value={filters.team}
              onChange={(e) =>
                applyAndNavigate({ team: e.target.value, page: 1 })
              }
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
            >
              <option value="all">
                {role === "super_admin"
                  ? t.filters.allTeams
                  : t.filters.allTeamMembers}
              </option>
              {teamOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          )}

          {/* Entered By (admin / team) */}
          {showHierarchyAndEnteredBy && (
            <select
              aria-label={t.filters.enteredByLabel}
              value={filters.enteredBy}
              onChange={(e) =>
                applyAndNavigate({
                  enteredBy: e.target.value as EnteredByFilterOption,
                  page: 1,
                })
              }
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
            >
              <option value="all">{t.filters.enteredByAll}</option>
              <option value="admin">{t.filters.enteredByAdmin}</option>
              <option value="team">{t.filters.enteredByTeam}</option>
            </select>
          )}

          {/* Date Range */}
          <div>
            <label
              htmlFor={`${basePath}-from`}
              className="mb-1 block text-[11px] font-medium text-slate-500"
            >
              {t.filters.fromDateLabel}
            </label>
            <input
              id={`${basePath}-from`}
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          <div>
            <label
              htmlFor={`${basePath}-to`}
              className="mb-1 block text-[11px] font-medium text-slate-500"
            >
              {t.filters.toDateLabel}
            </label>
            <input
              id={`${basePath}-to`}
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              className="min-h-11 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700"
            >
              {t.filters.applyFilters}
            </button>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleReset}
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                {t.filters.resetFilters}
              </button>
            )}
            {typeof totalCount === "number" && (
              <span className="px-2 text-xs font-medium text-slate-600">
                {formatNumber(totalCount, locale)} {t.filters.resultsFound}
              </span>
            )}
          </div>

          {canExport && (
            <a
              href={exportHref}
              title={t.filters.exportLimitNote}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-emerald-600 bg-emerald-50 px-4 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100"
            >
              <Download className="h-4 w-4" />
              {t.filters.exportExcel}
            </a>
          )}
        </div>
      </form>
    </div>
  );
}
