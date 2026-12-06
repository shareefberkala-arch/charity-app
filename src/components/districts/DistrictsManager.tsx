"use client";

import { useState } from "react";
import { MapPin, Pencil, Plus } from "lucide-react";
import {
  createDistrictAction,
  updateDistrictAction,
} from "@/app/(app)/districts/actions";
import { useI18n } from "@/components/i18n/I18nProvider";
import type { District } from "@/types/database";

interface DistrictsManagerProps {
  initialDistricts: District[];
}

export function DistrictsManager({ initialDistricts }: DistrictsManagerProps) {
  const { t } = useI18n();
  const [editing, setEditing] = useState<District | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function openAddForm() {
    setEditing(null);
    setName("");
    setCode("");
    setError(null);
    setSuccess(null);
    setShowForm(true);
  }

  function openEditForm(district: District) {
    setEditing(district);
    setName(district.name);
    setCode(district.code);
    setError(null);
    setSuccess(null);
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditing(null);
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);

    const result = editing
      ? await updateDistrictAction(editing.id, name, code)
      : await createDistrictAction(name, code);

    setSaving(false);

    if (!result.ok) {
      setError(result.error || t.app.unexpectedError);
      return;
    }

    setSuccess(
      editing ? t.districts.updatedSuccess : t.districts.createdSuccess
    );
    closeForm();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {t.districts.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{t.districts.subtitle}</p>
        </div>

        {!showForm && (
          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            {t.districts.addDistrict}
          </button>
        )}
      </div>

      {success && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {success}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
        >
          <h2 className="text-base font-semibold text-slate-900">
            {editing ? t.districts.editDistrict : t.districts.addDistrict}
          </h2>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="district-name"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                {t.districts.nameLabel}
              </label>
              <input
                id="district-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.districts.namePlaceholder}
                className="min-h-12 w-full rounded-xl border border-slate-300 px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="district-code"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                {t.districts.codeLabel}
              </label>
              <input
                id="district-code"
                type="text"
                required
                maxLength={3}
                value={code}
                onChange={(e) =>
                  setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))
                }
                placeholder={t.districts.codePlaceholder}
                className="min-h-12 w-full rounded-xl border border-slate-300 px-4 text-base font-semibold uppercase tracking-widest text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
              />
              <p className="mt-1 text-xs text-slate-500">
                {t.districts.codeHint}
              </p>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={saving}
              className="min-h-12 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {saving ? t.app.saving : t.app.save}
            </button>
            <button
              type="button"
              onClick={closeForm}
              className="min-h-12 rounded-xl border border-slate-300 bg-white px-5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {t.app.cancel}
            </button>
          </div>
        </form>
      )}

      {initialDistricts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          {t.districts.emptyState}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {initialDistricts.map((district) => (
            <div
              key={district.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-sm font-bold tracking-wider text-emerald-700">
                  {district.code}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold text-slate-900">
                    {district.name}
                  </p>
                  <p className="flex items-center gap-1 text-xs text-slate-500">
                    <MapPin className="h-3.5 w-3.5" />
                    {district.code}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openEditForm(district)}
                aria-label={`${t.app.edit} ${district.name}`}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-100"
              >
                <Pencil className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
