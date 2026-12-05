"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CreditCard, Printer, Search } from "lucide-react";
import { t } from "@/lib/i18n";

export interface ApprovedCardListItem {
  id: string;
  id_number: string | null;
  full_name: string;
  phone: string;
  districtLabel: string;
  approvalDate: string | null;
}

interface ApprovedIdCardsListProps {
  items: ApprovedCardListItem[];
  currentQuery: string;
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return "—";
  return new Date(parsed).toLocaleDateString();
}

export function ApprovedIdCardsList({
  items,
  currentQuery,
}: ApprovedIdCardsListProps) {
  const router = useRouter();
  const [search, setSearch] = useState(currentQuery);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clean = String(search ?? "").trim();
    if (clean) {
      router.push(`/id-cards?q=${encodeURIComponent(clean)}`);
    } else {
      router.push("/id-cards");
    }
  }

  function handleClear() {
    setSearch("");
    router.push("/id-cards");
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
          disabled
          title={t.idCards.bulkPrintHint}
          className="inline-flex min-h-12 cursor-not-allowed items-center gap-2 rounded-xl border border-slate-300 bg-slate-100 px-4 text-sm font-semibold text-slate-500"
        >
          <Printer className="h-4 w-4" />
          {t.idCards.bulkPrintButton}
        </button>
      </div>

      <form
        onSubmit={handleSearchSubmit}
        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.idCards.searchPlaceholder}
            className="min-h-12 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>

        <div className="flex gap-2">
          <button
            type="submit"
            className="min-h-12 flex-1 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white transition hover:bg-emerald-700 sm:flex-none"
          >
            {t.idCards.searchButton}
          </button>
          {currentQuery && (
            <button
              type="button"
              onClick={handleClear}
              className="min-h-12 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {t.idCards.clearSearch}
            </button>
          )}
        </div>
      </form>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          {t.idCards.emptyState}
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="grid gap-3 md:hidden">
            {items.map((item) => (
              <div
                key={item.id}
                className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono text-sm font-bold text-emerald-800">
                      {item.id_number || "—"}
                    </p>
                    <p className="mt-0.5 truncate text-base font-semibold text-slate-900">
                      {item.full_name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {item.districtLabel} · {formatDate(item.approvalDate)}
                    </p>
                  </div>
                </div>

                <div className="flex gap-2 border-t border-slate-100 pt-3">
                  <Link
                    href={`/id-cards/${item.id}`}
                    className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-semibold text-white transition hover:bg-emerald-700"
                  >
                    <CreditCard className="h-4 w-4" />
                    {t.idCards.viewCardButton}
                  </Link>
                  <button
                    type="button"
                    disabled
                    title={t.idCards.bulkPrintHint}
                    className="inline-flex min-h-11 flex-1 cursor-not-allowed items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 text-xs font-semibold text-slate-500"
                  >
                    <Printer className="h-4 w-4" />
                    {t.idCards.printButton}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3.5">{t.idCards.idNumberColumn}</th>
                  <th className="px-4 py-3.5">{t.idCards.nameColumn}</th>
                  <th className="px-4 py-3.5">{t.idCards.districtColumn}</th>
                  <th className="px-4 py-3.5">
                    {t.idCards.approvedDateColumn}
                  </th>
                  <th className="px-4 py-3.5 text-right">
                    {t.idCards.actionsColumn}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono font-semibold text-emerald-800">
                      {item.id_number || "—"}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-900">
                      {item.full_name}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      {item.districtLabel}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                      {formatDate(item.approvalDate)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          href={`/id-cards/${item.id}`}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white transition hover:bg-emerald-700"
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          {t.idCards.viewCardButton}
                        </Link>
                        <button
                          type="button"
                          disabled
                          title={t.idCards.bulkPrintHint}
                          className="inline-flex min-h-9 cursor-not-allowed items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-3 text-xs font-semibold text-slate-500"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          {t.idCards.printButton}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
