"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, Pencil, Plus, Tags } from "lucide-react";
import {
  createAidTypeAction,
  toggleAidTypeActiveAction,
  updateAidTypeAction,
} from "@/app/(app)/aid-types/actions";
import { useI18n } from "@/components/i18n/I18nProvider";
import { formatNumber } from "@/lib/i18n";
import type { AidType } from "@/types/database";

interface AidTypesManagerProps {
  initialAidTypes: AidType[];
  usageCounts: Record<string, number>;
}

export function AidTypesManager({
  initialAidTypes,
  usageCounts,
}: AidTypesManagerProps) {
  const router = useRouter();
  const { locale, t } = useI18n();

  const [name, setName] = useState("");
  const [nameMl, setNameMl] = useState("");
  const [nameKn, setNameKn] = useState("");
  const [sortOrder, setSortOrder] = useState("10");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editNameMl, setEditNameMl] = useState("");
  const [editNameKn, setEditNameKn] = useState("");
  const [editSortOrder, setEditSortOrder] = useState("0");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function startEdit(item: AidType) {
    setEditingId(Number(item.id));
    setEditName(item.name);
    setEditNameMl(item.name_ml ?? "");
    setEditNameKn(item.name_kn ?? "");
    setEditSortOrder(String(item.sort_order ?? 0));
    setError(null);
    setSuccess(null);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setBusy(true);

    const res = await createAidTypeAction({
      name,
      nameMl,
      nameKn,
      sortOrder,
      isActive: true,
    });
    setBusy(false);

    if (!res.ok) {
      setError(res.error || t.app.unexpectedError);
      return;
    }

    setName("");
    setNameMl("");
    setNameKn("");
    setSortOrder((prev) => String((Number(prev) || 0) + 10));
    setSuccess(t.aidTypesPage.createdSuccess);
    router.refresh();
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingId) return;

    setError(null);
    setSuccess(null);
    setBusy(true);

    const res = await updateAidTypeAction({
      id: editingId,
      name: editName,
      nameMl: editNameMl,
      nameKn: editNameKn,
      sortOrder: editSortOrder,
    });
    setBusy(false);

    if (!res.ok) {
      setError(res.error || t.app.unexpectedError);
      return;
    }

    setEditingId(null);
    setSuccess(t.aidTypesPage.updatedSuccess);
    router.refresh();
  }

  async function handleToggleActive(item: AidType) {
    setError(null);
    setSuccess(null);
    setBusy(true);
    const res = await toggleAidTypeActiveAction(
      Number(item.id),
      !item.is_active
    );
    setBusy(false);

    if (!res.ok) {
      setError(res.error || t.app.unexpectedError);
      return;
    }

    setSuccess(t.aidTypesPage.updatedSuccess);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
          <Tags className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {t.aidTypesPage.title}
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            {t.aidTypesPage.subtitle}
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{success}</span>
        </div>
      )}

      {/* Add Form */}
      <form
        onSubmit={handleCreate}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <h2 className="text-base font-semibold text-slate-900">
          {t.aidTypesPage.addTitle}
        </h2>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="aid-en"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              {t.aidTypesPage.englishNameLabel}{" "}
              <span className="text-red-600">*</span>
            </label>
            <input
              id="aid-en"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.aidTypesPage.englishNamePlaceholder}
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="aid-ml"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              {t.aidTypesPage.malayalamNameLabel}
            </label>
            <input
              id="aid-ml"
              type="text"
              value={nameMl}
              onChange={(e) => setNameMl(e.target.value)}
              placeholder={t.aidTypesPage.malayalamNamePlaceholder}
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="aid-kn"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              {t.aidTypesPage.kannadaNameLabel}
            </label>
            <input
              id="aid-kn"
              type="text"
              value={nameKn}
              onChange={(e) => setNameKn(e.target.value)}
              placeholder={t.aidTypesPage.kannadaNamePlaceholder}
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="aid-order"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              {t.aidTypesPage.sortOrderLabel}
            </label>
            <input
              id="aid-order"
              type="number"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={busy || !name.trim()}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
        >
          <Plus className="h-4 w-4" />
          {t.app.add}
        </button>
      </form>

      {/* Existing Aid Types */}
      {initialAidTypes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          {t.aidTypesPage.emptyState}
        </div>
      ) : (
        <div className="space-y-3">
          {initialAidTypes.map((item) => {
            const id = Number(item.id);
            const count =
              usageCounts[String(item.name ?? "").trim().toLowerCase()] ?? 0;
            const isEditing = editingId === id;

            return (
              <div
                key={id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                {isEditing ? (
                  <form onSubmit={handleSaveEdit} className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600">
                          {t.aidTypesPage.englishNameLabel} *
                        </label>
                        <input
                          type="text"
                          required
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 outline-none focus:border-emerald-600"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600">
                          {t.aidTypesPage.malayalamNameLabel}
                        </label>
                        <input
                          type="text"
                          value={editNameMl}
                          onChange={(e) => setEditNameMl(e.target.value)}
                          className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 outline-none focus:border-emerald-600"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600">
                          {t.aidTypesPage.kannadaNameLabel}
                        </label>
                        <input
                          type="text"
                          value={editNameKn}
                          onChange={(e) => setEditNameKn(e.target.value)}
                          className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 outline-none focus:border-emerald-600"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600">
                          {t.aidTypesPage.sortOrderLabel}
                        </label>
                        <input
                          type="number"
                          value={editSortOrder}
                          onChange={(e) => setEditSortOrder(e.target.value)}
                          className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 outline-none focus:border-emerald-600"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="submit"
                        disabled={busy}
                        className="min-h-10 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        {t.app.save}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="min-h-10 rounded-xl border border-slate-300 px-4 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        {t.app.cancel}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-600">
                          #{formatNumber(item.sort_order, locale)}
                        </span>
                        <h3 className="text-base font-semibold text-slate-900">
                          {item.name}
                        </h3>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            item.is_active
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-slate-200 bg-slate-100 text-slate-600"
                          }`}
                        >
                          {item.is_active
                            ? t.aidTypesPage.activeLabel
                            : t.aidTypesPage.inactiveLabel}
                        </span>
                        <span className="text-xs text-slate-500">
                          ({formatNumber(count, locale)}{" "}
                          {t.aidTypesPage.applicationsCountLabel})
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                        <span>
                          {t.language.ml}:{" "}
                          <strong className="font-medium text-slate-800">
                            {item.name_ml || "—"}
                          </strong>
                        </span>
                        <span>
                          {t.language.kn}:{" "}
                          <strong className="font-medium text-slate-800">
                            {item.name_kn || "—"}
                          </strong>
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        {t.app.edit}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleToggleActive(item)}
                        className={`min-h-10 rounded-xl border px-3 text-xs font-semibold transition disabled:opacity-60 ${
                          item.is_active
                            ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                            : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                        }`}
                      >
                        {item.is_active
                          ? t.aidTypesPage.deactivateButton
                          : t.aidTypesPage.activateButton}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
