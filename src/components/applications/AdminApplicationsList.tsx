"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  FilePlus2,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  User,
  Users,
} from "lucide-react";
import { StatusBadge } from "@/components/applications/StatusBadge";
import { t } from "@/lib/i18n";
import type { Beneficiary, BeneficiaryStatus, District } from "@/types/database";

export interface AdminApplicationListItem extends Beneficiary {
  signedPhotoUrl: string | null;
  districtName: string | null;
  districtCode: string | null;
  creatorName: string | null;
  teamCode: string | null;
  enteredByAdmin: boolean;
}

interface AdminApplicationsListProps {
  applications: AdminApplicationListItem[];
  districts: District[];
  totalCount: number;
  page: number;
  pageSize: number;
  currentStatus: string;
  currentDistrict: string;
  currentQuery: string;
}

const STATUS_OPTIONS: Array<BeneficiaryStatus | "all"> = [
  "submitted",
  "returned",
  "approved",
  "rejected",
  "draft",
  "all",
];

export function AdminApplicationsList({
  applications,
  districts,
  totalCount,
  page,
  pageSize,
  currentStatus,
  currentDistrict,
  currentQuery,
}: AdminApplicationsListProps) {
  const router = useRouter();
  const [searchInput, setSearchInput] = useState(currentQuery);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  function navigateWithParams(overrides: {
    status?: string;
    district?: string;
    q?: string;
    page?: number;
  }) {
    const params = new URLSearchParams();
    const nextStatus = overrides.status ?? currentStatus;
    const nextDistrict = overrides.district ?? currentDistrict;
    const nextQuery =
      overrides.q !== undefined ? overrides.q : currentQuery;
    const nextPage = overrides.page ?? 1;

    params.set("status", nextStatus);
    if (nextDistrict && nextDistrict !== "all") {
      params.set("district", nextDistrict);
    }
    if (String(nextQuery).trim()) {
      params.set("q", String(nextQuery).trim());
    }
    if (nextPage > 1) {
      params.set("page", String(nextPage));
    }

    router.push(`/applications?${params.toString()}`);
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    navigateWithParams({ q: searchInput, page: 1 });
  }

  function handleReset() {
    setSearchInput("");
    router.push("/applications?status=submitted");
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {t.adminReview.pageTitle}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {t.adminReview.pageSubtitle}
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

      {/* Status Pills */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {STATUS_OPTIONS.map((status) => {
          const active = currentStatus === status;
          const label =
            status === "all"
              ? t.applications.allStatuses
              : t.applications.statuses[status];

          return (
            <button
              key={status}
              type="button"
              onClick={() => navigateWithParams({ status, page: 1 })}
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

      {/* Search & District Filter */}
      <form
        onSubmit={handleSearchSubmit}
        className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-[1fr_220px_auto]"
      >
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t.applications.searchPlaceholder}
            className="min-h-12 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>

        <select
          aria-label={t.adminReview.filterDistrictLabel}
          value={currentDistrict}
          onChange={(e) =>
            navigateWithParams({ district: e.target.value, page: 1 })
          }
          className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
        >
          <option value="all">{t.adminReview.allDistricts}</option>
          {districts.map((d) => (
            <option key={d.id} value={String(d.id)}>
              {d.name} ({d.code})
            </option>
          ))}
        </select>

        <div className="flex gap-2">
          <button
            type="submit"
            className="min-h-12 flex-1 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700 sm:flex-none"
          >
            {t.adminReview.applyFilters}
          </button>
          {(currentQuery || currentDistrict !== "all") && (
            <button
              type="button"
              onClick={handleReset}
              className="min-h-12 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {t.adminReview.resetFilters}
            </button>
          )}
        </div>
      </form>

      {/* Applications List */}
      {applications.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          {t.applications.emptyState}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {applications.map((item) => (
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

                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <p className="text-xs font-medium text-emerald-700">
                      {item.aid_type}
                    </p>
                    {item.enteredByAdmin && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                        <ShieldCheck className="h-3 w-3" />
                        {t.applications.enteredByAdminBadge}
                      </span>
                    )}
                  </div>

                  <div className="mt-2 space-y-1 text-xs text-slate-600">
                    <p className="flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-slate-400" />
                      <span>{item.phone}</span>
                    </p>
                    <p className="flex items-center gap-1.5 truncate">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">
                        {item.districtName
                          ? `${item.districtName} (${item.districtCode ?? ""})`
                          : item.place}
                        {item.teamCode ? ` · ${item.teamCode}` : ""}
                      </span>
                    </p>
                    {item.creatorName && (
                      <p className="flex items-center gap-1.5 truncate">
                        <Users className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">
                          {t.adminReview.submittedByLabel}: {item.creatorName}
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
                <span className="font-semibold text-slate-700">
                  {item.id_number ?? ""}
                </span>
                <span className="font-semibold text-emerald-700">
                  {item.enteredByAdmin &&
                  (item.status === "draft" || item.status === "returned")
                    ? t.applications.editAction
                    : item.status === "submitted"
                      ? t.adminReview.reviewAction
                      : t.applications.viewAction}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Server-side Pagination */}
      {totalCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <p className="text-sm text-slate-600">
            {t.adminReview.showingPage}{" "}
            <span className="font-semibold text-slate-900">{page}</span>{" "}
            {t.adminReview.ofPages}{" "}
            <span className="font-semibold text-slate-900">{totalPages}</span>{" "}
            ({totalCount} {t.adminReview.totalRecords})
          </p>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => navigateWithParams({ page: page - 1 })}
              className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ChevronLeft className="h-4 w-4" />
              {t.adminReview.previousPage}
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => navigateWithParams({ page: page + 1 })}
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
