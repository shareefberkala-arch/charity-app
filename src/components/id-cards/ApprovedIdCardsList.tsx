"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Printer,
} from "lucide-react";
import {
  BeneficiaryFilterBar,
  type AidTypeFilterOption,
} from "@/components/applications/BeneficiaryFilterBar";
import { useI18n } from "@/components/i18n/I18nProvider";
import {
  buildFilterQueryString,
  type BeneficiaryListFilters,
  type FilterTeamOption,
} from "@/lib/applications/filters";
import { formatDate, formatNumber } from "@/lib/i18n";
import type { District, Division, Unit } from "@/types/database";

const MAX_BULK_CARDS = 20;

export interface ApprovedCardListItem {
  id: string;
  id_number: string | null;
  full_name: string;
  phone: string;
  districtLabel: string;
  divisionName: string | null;
  unitName: string | null;
  aidTypeLabel: string;
  approvalDate: string | null;
}

interface ApprovedIdCardsListProps {
  items: ApprovedCardListItem[];
  districts: District[];
  divisions: Division[];
  units: Unit[];
  teamOptions: FilterTeamOption[];
  aidTypes: AidTypeFilterOption[];
  totalCount: number;
  pageSize: number;
  filters: BeneficiaryListFilters;
}

export function ApprovedIdCardsList({
  items,
  districts,
  divisions,
  units,
  teamOptions,
  aidTypes,
  totalCount,
  pageSize,
  filters,
}: ApprovedIdCardsListProps) {
  const router = useRouter();
  const { locale, t } = useI18n();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [limitWarning, setLimitWarning] = useState(false);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const pageIds = useMemo(() => items.map((item) => item.id), [items]);
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const allOnPageSelected =
    pageIds.length > 0 &&
    pageIds
      .slice(0, MAX_BULK_CARDS)
      .every((id) => selectedSet.has(id));

  function toggleOne(id: string) {
    setLimitWarning(false);
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= MAX_BULK_CARDS) {
        setLimitWarning(true);
        return prev;
      }
      return [...prev, id];
    });
  }

  function toggleSelectAllPage() {
    setLimitWarning(false);
    if (allOnPageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
      return;
    }

    const merged = Array.from(new Set([...selectedIds, ...pageIds]));
    if (merged.length > MAX_BULK_CARDS) {
      setLimitWarning(true);
      setSelectedIds(merged.slice(0, MAX_BULK_CARDS));
    } else {
      setSelectedIds(merged);
    }
  }

  function handlePrintSelected() {
    if (selectedIds.length === 0) return;
    const idsParam = selectedIds.slice(0, MAX_BULK_CARDS).join(",");
    router.push(`/id-cards/print?ids=${encodeURIComponent(idsParam)}`);
  }

  function goToPage(nextPage: number) {
    const qs = buildFilterQueryString(
      { ...filters, page: nextPage },
      { includeStatus: false, includePage: true }
    );
    router.push(qs ? `/id-cards?${qs}` : "/id-cards");
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {t.idCards.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{t.idCards.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={handlePrintSelected}
          disabled={selectedIds.length === 0}
          className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
        >
          <Printer className="h-4 w-4" />
          {t.idCards.printSelectedButton}
          {selectedIds.length > 0
            ? ` (${formatNumber(selectedIds.length, locale)})`
            : ""}
        </button>
      </div>

      {limitWarning && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>{t.idCards.bulkLimitWarning}</span>
        </div>
      )}

      <BeneficiaryFilterBar
        basePath="/id-cards"
        role="super_admin"
        filters={filters}
        districts={districts}
        divisions={divisions}
        units={units}
        teamOptions={teamOptions}
        aidTypes={aidTypes}
        totalCount={totalCount}
        showStatusFilter={false}
        includeIdSort
      />

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          {t.idCards.emptyState}
        </div>
      ) : (
        <>
          {/* Mobile Select All Bar */}
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 md:hidden">
            <label className="flex min-h-10 cursor-pointer items-center gap-3 text-sm font-medium text-slate-800">
              <input
                type="checkbox"
                checked={allOnPageSelected}
                onChange={toggleSelectAllPage}
                className="h-5 w-5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
              />
              <span>{t.idCards.selectAllPage}</span>
            </label>
            {selectedIds.length > 0 && (
              <span className="text-xs font-semibold text-emerald-700">
                {formatNumber(selectedIds.length, locale)} /{" "}
                {formatNumber(MAX_BULK_CARDS, locale)} {t.idCards.selectedCount}
              </span>
            )}
          </div>

          {/* Mobile Cards */}
          <div className="grid gap-3 md:hidden">
            {items.map((item) => {
              const checked = selectedSet.has(item.id);
              return (
                <div
                  key={item.id}
                  className={`space-y-3 rounded-2xl border bg-white p-4 shadow-sm transition ${
                    checked
                      ? "border-emerald-500 ring-1 ring-emerald-500/30"
                      : "border-slate-200"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleOne(item.id)}
                      aria-label={item.full_name}
                      className="mt-1 h-5 w-5 shrink-0 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-sm font-bold text-emerald-800">
                        {item.id_number || "—"}
                      </p>
                      <p className="mt-0.5 truncate text-base font-semibold text-slate-900">
                        {item.full_name}
                      </p>
                      <p className="text-xs font-medium text-emerald-700">
                        {item.aidTypeLabel}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {item.districtLabel} ·{" "}
                        {formatDate(item.approvalDate, locale)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {t.idCards.divisionLabel}: {item.divisionName || "—"} ·{" "}
                        {t.idCards.unitLabel}: {item.unitName || "—"}
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-2 border-t border-slate-100 pt-3">
                    <Link
                      href={`/cards/${item.id}`}
                      className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-semibold text-white transition hover:bg-emerald-700"
                    >
                      <CreditCard className="h-4 w-4" />
                      {t.idCards.viewCardButton}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="w-12 px-4 py-3.5">
                    <input
                      type="checkbox"
                      checked={allOnPageSelected}
                      onChange={toggleSelectAllPage}
                      aria-label={t.idCards.selectAllPage}
                      className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                    />
                  </th>
                  <th className="px-4 py-3.5">{t.idCards.idNumberColumn}</th>
                  <th className="px-4 py-3.5">{t.idCards.nameColumn}</th>
                  <th className="px-4 py-3.5">{t.idCards.districtColumn}</th>
                  <th className="px-4 py-3.5">{t.idCards.divisionLabel}</th>
                  <th className="px-4 py-3.5">{t.idCards.unitLabel}</th>
                  <th className="px-4 py-3.5">{t.idCards.aidTypeLabel}</th>
                  <th className="px-4 py-3.5">
                    {t.idCards.approvedDateColumn}
                  </th>
                  <th className="px-4 py-3.5 text-right">
                    {t.idCards.actionsColumn}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => {
                  const checked = selectedSet.has(item.id);
                  return (
                    <tr
                      key={item.id}
                      className={
                        checked ? "bg-emerald-50/40" : "hover:bg-slate-50/70"
                      }
                    >
                      <td className="px-4 py-3.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleOne(item.id)}
                          aria-label={item.full_name}
                          className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                        />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono font-semibold text-emerald-800">
                        {item.id_number || "—"}
                      </td>
                      <td className="px-4 py-3.5 font-medium text-slate-900">
                        {item.full_name}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">
                        {item.districtLabel}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">
                        {item.divisionName || "—"}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">
                        {item.unitName || "—"}
                      </td>
                      <td className="px-4 py-3.5 text-emerald-700 font-medium">
                        {item.aidTypeLabel}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                        {formatDate(item.approvalDate, locale)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <Link
                          href={`/cards/${item.id}`}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white transition hover:bg-emerald-700"
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          {t.idCards.printButton}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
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
