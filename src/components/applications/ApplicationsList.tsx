"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  FilePlus2,
  MapPin,
  Phone,
  Search,
  User,
  Users,
} from "lucide-react";
import { StatusBadge } from "@/components/applications/StatusBadge";
import { t } from "@/lib/i18n";
import type { Beneficiary, BeneficiaryStatus } from "@/types/database";

export interface BeneficiaryListItem extends Beneficiary {
  signedPhotoUrl: string | null;
  creatorName: string | null;
}

interface ApplicationsListProps {
  applications: BeneficiaryListItem[];
  isLeader: boolean;
}

const STATUS_FILTERS: Array<"all" | BeneficiaryStatus> = [
  "all",
  "draft",
  "returned",
  "submitted",
  "approved",
  "rejected",
];

export function ApplicationsList({
  applications,
  isLeader,
}: ApplicationsListProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | BeneficiaryStatus>(
    "all"
  );

  const filtered = useMemo(() => {
    const query = String(search ?? "").trim().toLowerCase();

    return applications.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) {
        return false;
      }
      if (!query) return true;

      const name = String(item.full_name ?? "").toLowerCase();
      const phone = String(item.phone ?? "").toLowerCase();
      return name.includes(query) || phone.includes(query);
    });
  }, [applications, search, statusFilter]);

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

      {/* Search & Status Filters */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.applications.searchPlaceholder}
            className="min-h-12 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {STATUS_FILTERS.map((status) => {
            const active = statusFilter === status;
            const label =
              status === "all"
                ? t.applications.allStatuses
                : t.applications.statuses[status];

            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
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
      </div>

      {applications.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          {t.applications.emptyState}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          {t.applications.emptySearch}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {filtered.map((item) => {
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
                      {item.aid_type}
                    </p>

                    <div className="mt-2 space-y-1 text-xs text-slate-600">
                      <p className="flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        <span>{item.phone}</span>
                      </p>
                      <p className="flex items-center gap-1.5 truncate">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">{item.place}</span>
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
                  <span className="font-medium text-slate-500">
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
    </div>
  );
}
