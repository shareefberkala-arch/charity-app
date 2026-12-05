"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CheckCircle2, HandHeart, Plus } from "lucide-react";
import { addAidRecordAction } from "@/app/(app)/applications/[id]/actions";
import { t } from "@/lib/i18n";
import type { AidRecordItem } from "@/types/database";

interface AidHistorySectionProps {
  beneficiaryId: string;
  defaultAidType: string;
  initialRecords: AidRecordItem[];
  canAddRecord: boolean;
}

function formatAmount(value: number): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return "0.00";
  return num.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDate(raw: string): string {
  if (!raw) return "—";
  const parsed = Date.parse(raw);
  if (Number.isNaN(parsed)) return raw;
  return new Date(parsed).toLocaleDateString();
}

export function AidHistorySection({
  beneficiaryId,
  defaultAidType,
  initialRecords,
  canAddRecord,
}: AidHistorySectionProps) {
  const router = useRouter();
  const todayIso = new Date().toISOString().split("T")[0];

  const [records, setRecords] = useState<AidRecordItem[]>(initialRecords);
  const [date, setDate] = useState(todayIso);
  const [aidType, setAidType] = useState(defaultAidType);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const totalAid = useMemo(
    () =>
      records.reduce((sum, item) => {
        const val = Number(item.amount ?? 0);
        return sum + (Number.isFinite(val) ? val : 0);
      }, 0),
    [records]
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canAddRecord) return;

    setError(null);
    setSuccess(null);
    setSaving(true);

    const result = await addAidRecordAction({
      beneficiaryId,
      date,
      aidType,
      description,
      amount,
    });

    setSaving(false);

    if (!result.ok || !result.record) {
      setError(result.error || t.app.unexpectedError);
      return;
    }

    setRecords((prev) => [result.record!, ...prev]);
    setAmount("");
    setDescription("");
    setSuccess(t.aidRecords.addedSuccess);
    router.refresh();
  }

  return (
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <HandHeart className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {t.aidRecords.sectionTitle}
            </h2>
            <p className="text-xs text-slate-500">
              {t.aidRecords.sectionSubtitle}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-right">
          <p className="text-[11px] font-medium text-emerald-700">
            {t.aidRecords.totalAidLabel} ({records.length}{" "}
            {t.aidRecords.recordCountSuffix})
          </p>
          <p className="text-lg font-bold text-emerald-950">
            {formatAmount(totalAid)}
          </p>
        </div>
      </div>

      {/* Aid History Table / Cards */}
      {records.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
          {t.aidRecords.emptyState}
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="space-y-2.5 md:hidden">
            {records.map((rec) => (
              <div
                key={rec.id}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-emerald-800">
                    {rec.aid_type}
                  </span>
                  <span className="font-mono font-bold text-slate-900">
                    {formatAmount(rec.amount)}
                  </span>
                </div>
                {rec.description && (
                  <p className="mt-1 text-xs text-slate-700">
                    {rec.description}
                  </p>
                )}
                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                  <span>{formatDate(rec.date)}</span>
                  <span>
                    {t.aidRecords.givenByColumn}:{" "}
                    {rec.given_by_name || "—"}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-3.5 py-3">{t.aidRecords.dateColumn}</th>
                  <th className="px-3.5 py-3">{t.aidRecords.aidTypeColumn}</th>
                  <th className="px-3.5 py-3">
                    {t.aidRecords.descriptionColumn}
                  </th>
                  <th className="px-3.5 py-3 text-right">
                    {t.aidRecords.amountColumn}
                  </th>
                  <th className="px-3.5 py-3">{t.aidRecords.givenByColumn}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((rec) => (
                  <tr key={rec.id}>
                    <td className="whitespace-nowrap px-3.5 py-3 text-slate-700">
                      {formatDate(rec.date)}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3 font-medium text-emerald-800">
                      {rec.aid_type}
                    </td>
                    <td className="px-3.5 py-3 text-slate-600">
                      {rec.description || "—"}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3 text-right font-mono font-semibold text-slate-900">
                      {formatAmount(rec.amount)}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3 text-slate-600">
                      {rec.given_by_name || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Add Aid Record Form (super_admin & team_leader only) */}
      {canAddRecord && (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 border-t border-slate-200 pt-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900">
              {t.aidRecords.addTitle}
            </h3>
            <p className="text-xs text-slate-500">
              {t.aidRecords.immutableNote}
            </p>
          </div>

          {success && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{success}</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="aid-date"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                {t.aidRecords.dateLabel}
              </label>
              <input
                id="aid-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="aid-type"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                {t.aidRecords.aidTypeLabel}
              </label>
              <input
                id="aid-type"
                type="text"
                required
                value={aidType}
                onChange={(e) => setAidType(e.target.value)}
                placeholder={t.aidRecords.aidTypePlaceholder}
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="aid-amount"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                {t.aidRecords.amountLabel}
              </label>
              <input
                id="aid-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={t.aidRecords.amountPlaceholder}
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="aid-description"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              {t.aidRecords.descriptionLabel}
            </label>
            <textarea
              id="aid-description"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t.aidRecords.descriptionPlaceholder}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {saving ? t.aidRecords.adding : t.aidRecords.addButton}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
