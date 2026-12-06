"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  FilePlus2,
  MapPin,
  Phone,
  User,
  Users,
} from "lucide-react";
import {
  BeneficiaryFilterBar,
  type AidTypeFilterOption,
} from "@/components/applications/BeneficiaryFilterBar";
import { OfflineDraftsSection } from "@/components/applications/OfflineDraftsSection";
import { StatusBadge } from "@/components/applications/StatusBadge";
import { useI18n } from "@/components/i18n/I18nProvider";
import {
  buildFilterQueryString,
  type BeneficiaryListFilters,
  type FilterTeamOption,
} from "@/lib/applications/filters";
import { formatNumber } from "@/lib/i18n";
import type { Beneficiary, Division, Unit, UserRole } from "@/types/database";

export interface BeneficiaryListItem extends Beneficiary {
  signedPhotoUrl: string | null;
  divisionName: string | null;
  unitName: string | null;
  aidTypeLabel: string;
  creatorName: string | null;
}

interface ApplicationsListProps {
  userId: string;
  applications: BeneficiaryListItem[];
  role: UserRole;
  fixedDistrictId?: number | null;
  divisions: Division[];
  units: Unit[];
  teamOptions: FilterTeamOption[];
  aidTypes: AidTypeFilterOption[];
  totalCount: number;
  pageSize: number;
  filters: BeneficiaryListFilters;
}

export function ApplicationsList({
  userId,
  applications,
  role,
  fixedDistrictId = null,
  divisions,
  units,
  teamOptions,
  aidTypes,
  totalCount,
  pageSize,
  filters,
}: ApplicationsListProps) {
  const router = useRouter();
  const { locale, t } = useI18n();
  const isLeader = role === "team_leader";
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  function goToPage(nextPage: number) {
    const qs = buildFilterQueryString(
      { ...filters, page: nextPage },
      { includeStatus: true, includePage: true }
    );
    router.push(qs ? `/applications?${qs}` : "/applications");
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {isLeader ? t.applications.teamTitle : t.applications.myTitle}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {isLeader
              ? t.applications.teamSubtitle
              : t.applications.mySubtitle}
          </p>
        </div>

        <Link
          href="/applications/new"
          className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700"
        >
          <FilePlus2 className="h-4 w-4" />
          {t.applications.newButton}
        </Link>
      </div>

      <BeneficiaryFilterBar
        basePath="/applications"
        role={role}
        filters={filters}
        divisions={divisions}
        units={units}
        fixedDistrictId={fixedDistrictId}
        teamOptions={teamOptions}
        aidTypes={aidTypes}
        totalCount={totalCount}
        showStatusFilter
        defaultStatus="all"
        includeIdSort
      />

      <OfflineDraftsSection userId={userId} />

      {applications.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          {t.applications.emptyState}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {applications.map((item) => {
            const isEditable =
              item.status === "draft" || item.status === "returned";

            return (
              <Link
                key={item.id}
                href={`/applications/${item.id}`}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-emerald-300 hover:shadow"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                    {item.signedPhotoUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={item.signedPhotoUrl}
                        alt={item.full_name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <User className="h-6 w-6 text-slate-300" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate text-base font-semibold text-slate-900">
                        {item.full_name}
                      </p>
                      <StatusBadge status={item.status} />
                    </div>

                    <p className="mt-1 text-xs font-medium text-emerald-700">
                      {item.aidTypeLabel}
                    </p>

                    <div className="mt-2 space-y-1 text-xs text-slate-600">
                      <p className="flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        <span>{item.phone || "—"}</span>
                      </p>
                      <p className="flex items-center gap-1.5 truncate">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">{item.place || "—"}</span>
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {t.applications.divisionLabel}:{" "}
                        <span className="font-medium text-slate-700">
                          {item.divisionName || "—"}
                        </span>
                        {" · "}
                        {t.applications.unitLabel}:{" "}
                        <span className="font-medium text-slate-700">
                          {item.unitName || "—"}
                        </span>
                      </p>
                      {isLeader && item.creatorName && (
                        <p className="flex items-center gap-1.5 truncate">
                          <Users className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span className="truncate">
                            {t.applications.submittedByLabel}:{" "}
                            {item.creatorName}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {(item.status === "returned" || item.status === "rejected") &&
                  item.review_note && (
                    <div
                      className={`rounded-xl border px-3 py-2 text-xs ${
                        item.status === "rejected"
                          ? "border-red-200 bg-red-50 text-red-800"
                          : "border-amber-200 bg-amber-50 text-amber-900"
                      }`}
                    >
                      <span className="font-semibold">
                        {t.applications.reviewNoteLabel}:{" "}
                      </span>
                      <span>{item.review_note}</span>
                    </div>
                  )}

                <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
                  <span className="font-mono font-medium text-slate-500">
                    {item.id_number ? item.id_number : ""}
                  </span>
                  <span className="font-semibold text-emerald-700">
                    {isEditable
                      ? t.applications.editAction
                      : t.applications.viewAction}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {totalCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <p className="text-sm text-slate-600">
            {t.adminReview.showingPage}{" "}
            <span className="font-semibold text-slate-900">
              {formatNumber(filters.page, locale)}
            </span>{" "}
            {t.adminReview.ofPages}{" "}
            <span className="font-semibold text-slate-900">
              {formatNumber(totalPages, locale)}
            </span>{" "}
            ({formatNumber(totalCount, locale)} {t.adminReview.totalRecords})
          </p>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={filters.page <= 1}
              onClick={() => goToPage(filters.page - 1)}
              className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ChevronLeft className="h-4 w-4" />
              {t.adminReview.previousPage}
            </button>
            <button
              type="button"
              disabled={filters.page >= totalPages}
              onClick={() => goToPage(filters.page + 1)}
              className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t.adminReview.nextPage}
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
