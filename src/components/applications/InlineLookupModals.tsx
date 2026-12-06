"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { createClient } from "@/lib/supabase/client";
import type { AidType, Division, Unit } from "@/types/database";

export function InlineAddDivisionModal({
  districtId,
  existingDivisions,
  onClose,
  onSelected,
}: {
  districtId: number;
  existingDivisions: Division[];
  onClose: () => void;
  onSelected: (division: Division, infoMessage?: string) => void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) {
      setError(t.app.requiredField);
      return;
    }

    const existing = existingDivisions.find(
      (d) =>
        Number(d.district_id) === districtId &&
        d.name.trim().toLowerCase() === clean.toLowerCase()
    );
    if (existing) {
      onSelected(existing, t.applications.duplicateDivisionSelected);
      return;
    }

    setError(null);
    setBusy(true);
    const supabase = createClient();
    const { data, error: insertError } = await supabase
      .from("divisions")
      .insert({ district_id: districtId, name: clean })
      .select("id, district_id, name")
      .single();
    setBusy(false);

    if (insertError) {
      if (insertError.code === "23505") {
        const { data: refetch } = await supabase
          .from("divisions")
          .select("id, district_id, name")
          .eq("district_id", districtId);
        const match = (refetch ?? []).find(
          (r) => String(r.name ?? "").trim().toLowerCase() === clean.toLowerCase()
        );
        if (match) {
          onSelected(
            {
              id: Number(match.id),
              district_id: Number(match.district_id),
              name: String(match.name),
            },
            t.applications.duplicateDivisionSelected
          );
          return;
        }
      }
      setError(insertError.message || t.app.unexpectedError);
      return;
    }

    onSelected({
      id: Number(data.id),
      district_id: Number(data.district_id),
      name: String(data.name),
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold text-slate-900">
            {t.applications.inlineAddDivisionTitle}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.app.close}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            {t.applications.divisionLabel} <span className="text-red-600">*</span>
          </label>
          <input
            type="text"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.divisionsPage.addDivisionPlaceholder}
            className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>

        {error && (
          <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 rounded-xl border border-slate-300 px-4 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            {t.app.cancel}
          </button>
          <button
            type="submit"
            disabled={busy}
            className="min-h-10 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {busy ? t.app.saving : t.app.add}
          </button>
        </div>
      </form>
    </div>
  );
}

export function InlineAddUnitModal({
  divisionId,
  existingUnits,
  onClose,
  onSelected,
}: {
  divisionId: number;
  existingUnits: Unit[];
  onClose: () => void;
  onSelected: (unit: Unit, infoMessage?: string) => void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) {
      setError(t.app.requiredField);
      return;
    }

    const existing = existingUnits.find(
      (u) =>
        Number(u.division_id) === divisionId &&
        u.name.trim().toLowerCase() === clean.toLowerCase()
    );
    if (existing) {
      onSelected(existing, t.applications.duplicateUnitSelected);
      return;
    }

    setError(null);
    setBusy(true);
    const supabase = createClient();
    const { data, error: insertError } = await supabase
      .from("units")
      .insert({ division_id: divisionId, name: clean })
      .select("id, division_id, name")
      .single();
    setBusy(false);

    if (insertError) {
      if (insertError.code === "23505") {
        const { data: refetch } = await supabase
          .from("units")
          .select("id, division_id, name")
          .eq("division_id", divisionId);
        const match = (refetch ?? []).find(
          (r) => String(r.name ?? "").trim().toLowerCase() === clean.toLowerCase()
        );
        if (match) {
          onSelected(
            {
              id: Number(match.id),
              division_id: Number(match.division_id),
              name: String(match.name),
            },
            t.applications.duplicateUnitSelected
          );
          return;
        }
      }
      setError(insertError.message || t.app.unexpectedError);
      return;
    }

    onSelected({
      id: Number(data.id),
      division_id: Number(data.division_id),
      name: String(data.name),
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold text-slate-900">
            {t.applications.inlineAddUnitTitle}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.app.close}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            {t.applications.unitLabel} <span className="text-red-600">*</span>
          </label>
          <input
            type="text"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.divisionsPage.addUnitPlaceholder}
            className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>

        {error && (
          <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 rounded-xl border border-slate-300 px-4 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            {t.app.cancel}
          </button>
          <button
            type="submit"
            disabled={busy}
            className="min-h-10 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {busy ? t.app.saving : t.app.add}
          </button>
        </div>
      </form>
    </div>
  );
}

export function InlineAddAidTypeModal({
  existingAidTypes,
  onClose,
  onSelected,
}: {
  existingAidTypes: AidType[];
  onClose: () => void;
  onSelected: (aidType: AidType, infoMessage?: string) => void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [nameMl, setNameMl] = useState("");
  const [nameKn, setNameKn] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) {
      setError(t.app.requiredField);
      return;
    }

    const existing = existingAidTypes.find(
      (a) => a.name.trim().toLowerCase() === clean.toLowerCase()
    );
    if (existing) {
      onSelected(existing, t.applications.duplicateAidTypeSelected);
      return;
    }

    setError(null);
    setBusy(true);
    const supabase = createClient();

    const maxOrder = existingAidTypes.reduce(
      (max, item) => Math.max(max, Number(item.sort_order ?? 0)),
      0
    );

    const { data, error: insertError } = await supabase
      .from("aid_types")
      .insert({
        name: clean,
        name_ml: nameMl.trim() || null,
        name_kn: nameKn.trim() || null,
        is_active: true,
        sort_order: maxOrder + 10,
      })
      .select("id, name, name_ml, name_kn, is_active, sort_order")
      .single();
    setBusy(false);

    if (insertError) {
      if (insertError.code === "23505") {
        const { data: refetch } = await supabase
          .from("aid_types")
          .select("id, name, name_ml, name_kn, is_active, sort_order");
        const match = (refetch ?? []).find(
          (r) => String(r.name ?? "").trim().toLowerCase() === clean.toLowerCase()
        );
        if (match) {
          onSelected(
            {
              id: Number(match.id),
              name: String(match.name),
              name_ml: match.name_ml != null ? String(match.name_ml) : null,
              name_kn: match.name_kn != null ? String(match.name_kn) : null,
              is_active: match.is_active !== false,
              sort_order: Number(match.sort_order ?? 0),
            },
            t.applications.duplicateAidTypeSelected
          );
          return;
        }
      }
      setError(insertError.message || t.app.unexpectedError);
      return;
    }

    onSelected({
      id: Number(data.id),
      name: String(data.name),
      name_ml: data.name_ml != null ? String(data.name_ml) : null,
      name_kn: data.name_kn != null ? String(data.name_kn) : null,
      is_active: data.is_active !== false,
      sort_order: Number(data.sort_order ?? 0),
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold text-slate-900">
            {t.applications.inlineAddAidTypeTitle}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.app.close}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {t.aidTypesPage.englishNameLabel}{" "}
              <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.aidTypesPage.englishNamePlaceholder}
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {t.aidTypesPage.malayalamNameLabel}{" "}
              <span className="text-slate-400">
                {t.applications.optionalTag}
              </span>
            </label>
            <input
              type="text"
              value={nameMl}
              onChange={(e) => setNameMl(e.target.value)}
              placeholder={t.aidTypesPage.malayalamNamePlaceholder}
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {t.aidTypesPage.kannadaNameLabel}{" "}
              <span className="text-slate-400">
                {t.applications.optionalTag}
              </span>
            </label>
            <input
              type="text"
              value={nameKn}
              onChange={(e) => setNameKn(e.target.value)}
              placeholder={t.aidTypesPage.kannadaNamePlaceholder}
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>
        </div>

        {error && (
          <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 rounded-xl border border-slate-300 px-4 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            {t.app.cancel}
          </button>
          <button
            type="submit"
            disabled={busy}
            className="min-h-10 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {busy ? t.app.saving : t.app.add}
          </button>
        </div>
      </form>
    </div>
  );
}
