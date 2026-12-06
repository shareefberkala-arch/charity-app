"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  CheckCircle2,
  FileSpreadsheet,
  Layers,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import {
  bulkImportDivisionsUnitsAction,
  createDivisionAction,
  createUnitAction,
  deleteDivisionAction,
  deleteUnitAction,
  renameDivisionAction,
  renameUnitAction,
  type BulkImportEntry,
} from "@/app/(app)/divisions/actions";
import { useI18n } from "@/components/i18n/I18nProvider";
import { formatNumber } from "@/lib/i18n";
import type { District, Division, Unit } from "@/types/database";

interface DivisionsManagerProps {
  districts: District[];
  initialDivisions: Division[];
  initialUnits: Unit[];
  divisionCounts: Record<number, number>;
  unitCounts: Record<number, number>;
}

interface BulkImportPreview {
  entries: BulkImportEntry[];
  newDivisions: string[];
  newUnits: Array<{ divisionName: string; unitName: string }>;
  skipped: number;
}

export function DivisionsManager({
  districts,
  initialDivisions,
  initialUnits,
  divisionCounts,
  unitCounts,
}: DivisionsManagerProps) {
  const router = useRouter();
  const { locale, t } = useI18n();

  const [selectedDistrictId, setSelectedDistrictId] = useState<string>(
    districts[0]?.id != null ? String(districts[0].id) : ""
  );
  const [newDivisionName, setNewDivisionName] = useState("");
  const [unitDraftByDivision, setUnitDraftByDivision] = useState<
    Record<number, string>
  >({});

  const [editingDivisionId, setEditingDivisionId] = useState<number | null>(
    null
  );
  const [editingDivisionName, setEditingDivisionName] = useState("");
  const [editingUnitId, setEditingUnitId] = useState<number | null>(null);
  const [editingUnitName, setEditingUnitName] = useState("");

  const [bulkText, setBulkText] = useState("");
  const [bulkPreview, setBulkPreview] = useState<BulkImportPreview | null>(
    null
  );

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const districtDivisions = useMemo(() => {
    const distId = Number(selectedDistrictId);
    if (!Number.isInteger(distId) || distId <= 0) return [];
    return initialDivisions.filter((d) => Number(d.district_id) === distId);
  }, [initialDivisions, selectedDistrictId]);

  const unitsByDivision = useMemo(() => {
    const map = new Map<number, Unit[]>();
    for (const unit of initialUnits) {
      const divId = Number(unit.division_id);
      const list = map.get(divId) ?? [];
      list.push(unit);
      map.set(divId, list);
    }
    return map;
  }, [initialUnits]);

  function clearFeedback() {
    setError(null);
    setSuccess(null);
  }

  async function handleAddDivision(e: React.FormEvent) {
    e.preventDefault();
    clearFeedback();
    if (!selectedDistrictId) return;

    setBusy(true);
    const res = await createDivisionAction(selectedDistrictId, newDivisionName);
    setBusy(false);

    if (!res.ok) {
      setError(res.error || t.app.unexpectedError);
      return;
    }

    setNewDivisionName("");
    setSuccess(t.divisionsPage.createdSuccess);
    router.refresh();
  }

  async function handleRenameDivision(divisionId: number) {
    clearFeedback();
    setBusy(true);
    const res = await renameDivisionAction(divisionId, editingDivisionName);
    setBusy(false);

    if (!res.ok) {
      setError(res.error || t.app.unexpectedError);
      return;
    }

    setEditingDivisionId(null);
    setEditingDivisionName("");
    setSuccess(t.divisionsPage.updatedSuccess);
    router.refresh();
  }

  async function handleDeleteDivision(divisionId: number) {
    if (!window.confirm(t.divisionsPage.confirmDeleteDivision)) return;
    clearFeedback();
    setBusy(true);
    const res = await deleteDivisionAction(divisionId);
    setBusy(false);

    if (!res.ok) {
      setError(res.error || t.app.unexpectedError);
      return;
    }

    setSuccess(t.divisionsPage.deletedSuccess);
    router.refresh();
  }

  async function handleAddUnit(e: React.FormEvent, divisionId: number) {
    e.preventDefault();
    clearFeedback();
    const rawName = unitDraftByDivision[divisionId] ?? "";
    setBusy(true);
    const res = await createUnitAction(divisionId, rawName);
    setBusy(false);

    if (!res.ok) {
      setError(res.error || t.app.unexpectedError);
      return;
    }

    setUnitDraftByDivision((prev) => ({ ...prev, [divisionId]: "" }));
    setSuccess(t.divisionsPage.createdSuccess);
    router.refresh();
  }

  async function handleRenameUnit(unitId: number) {
    clearFeedback();
    setBusy(true);
    const res = await renameUnitAction(unitId, editingUnitName);
    setBusy(false);

    if (!res.ok) {
      setError(res.error || t.app.unexpectedError);
      return;
    }

    setEditingUnitId(null);
    setEditingUnitName("");
    setSuccess(t.divisionsPage.updatedSuccess);
    router.refresh();
  }

  async function handleDeleteUnit(unitId: number) {
    if (!window.confirm(t.divisionsPage.confirmDeleteUnit)) return;
    clearFeedback();
    setBusy(true);
    const res = await deleteUnitAction(unitId);
    setBusy(false);

    if (!res.ok) {
      setError(res.error || t.app.unexpectedError);
      return;
    }

    setSuccess(t.divisionsPage.deletedSuccess);
    router.refresh();
  }

  function handlePreviewBulkImport() {
    clearFeedback();
    const lines = bulkText.split(/\r?\n/);

    const existingDivMap = new Map<string, Division>();
    const existingUnitMap = new Map<string, Set<string>>();

    for (const div of districtDivisions) {
      const lowerDiv = div.name.trim().toLowerCase();
      existingDivMap.set(lowerDiv, div);
      const uSet = new Set<string>();
      for (const u of unitsByDivision.get(Number(div.id)) ?? []) {
        uSet.add(u.name.trim().toLowerCase());
      }
      existingUnitMap.set(lowerDiv, uSet);
    }

    const queuedDivMap = new Map<string, string>();
    const queuedUnitMap = new Map<string, Set<string>>();

    const entries: BulkImportEntry[] = [];
    const newDivisions: string[] = [];
    const newUnits: Array<{ divisionName: string; unitName: string }> = [];
    let skipped = 0;

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        skipped++;
        continue;
      }

      const commaIdx = line.indexOf(",");
      const divisionName =
        commaIdx === -1 ? line : line.slice(0, commaIdx).trim();
      const unitName =
        commaIdx === -1 ? null : line.slice(commaIdx + 1).trim() || null;

      if (!divisionName) {
        skipped++;
        continue;
      }

      entries.push({ divisionName, unitName });
      const lowerDiv = divisionName.toLowerCase();

      const existingDiv = existingDivMap.get(lowerDiv);
      let displayDivName = existingDiv?.name ?? queuedDivMap.get(lowerDiv);
      const createdDivNow = !displayDivName;

      if (!displayDivName) {
        displayDivName = divisionName;
        queuedDivMap.set(lowerDiv, divisionName);
        newDivisions.push(divisionName);
      }

      if (!unitName) {
        if (!createdDivNow) {
          skipped++;
        }
        continue;
      }

      const lowerUnit = unitName.toLowerCase();
      const existingUnits = existingUnitMap.get(lowerDiv);
      const queuedUnits = queuedUnitMap.get(lowerDiv) ?? new Set<string>();

      if (existingUnits?.has(lowerUnit) || queuedUnits.has(lowerUnit)) {
        skipped++;
        continue;
      }

      queuedUnits.add(lowerUnit);
      queuedUnitMap.set(lowerDiv, queuedUnits);
      newUnits.push({ divisionName: displayDivName, unitName });
    }

    setBulkPreview({ entries, newDivisions, newUnits, skipped });
  }

  async function handleConfirmBulkImport() {
    if (!bulkPreview || !selectedDistrictId) return;
    if (
      bulkPreview.newDivisions.length === 0 &&
      bulkPreview.newUnits.length === 0
    ) {
      setError(t.divisionsPage.nothingToImport);
      return;
    }

    clearFeedback();
    setBusy(true);
    const res = await bulkImportDivisionsUnitsAction(
      selectedDistrictId,
      bulkPreview.entries
    );
    setBusy(false);

    if (!res.ok) {
      setError(res.error || t.app.unexpectedError);
      return;
    }

    setBulkText("");
    setBulkPreview(null);
    setSuccess(
      `${t.divisionsPage.importSuccess} (+${formatNumber(res.createdDivisions ?? 0, locale)} ${t.applications.divisionLabel}, +${formatNumber(res.createdUnits ?? 0, locale)} ${t.applications.unitLabel})`
    );
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
          <Layers className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {t.divisionsPage.title}
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            {t.divisionsPage.subtitle}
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

      {districts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          {t.divisionsPage.noDistrictsEmpty}
        </div>
      ) : (
        <>
          {/* District selector + Add Division */}
          <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 sm:p-5">
            <div>
              <label
                htmlFor="divisions-district"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                {t.divisionsPage.selectDistrictLabel}
              </label>
              <select
                id="divisions-district"
                value={selectedDistrictId}
                onChange={(e) => {
                  setSelectedDistrictId(e.target.value);
                  setBulkPreview(null);
                  setEditingDivisionId(null);
                  setEditingUnitId(null);
                  clearFeedback();
                }}
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
              >
                {districts.map((d) => (
                  <option key={d.id} value={String(d.id)}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
            </div>

            <form onSubmit={handleAddDivision} className="flex flex-col justify-end">
              <label
                htmlFor="new-division-name"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                {t.divisionsPage.addDivisionButton}
              </label>
              <div className="flex gap-2">
                <input
                  id="new-division-name"
                  type="text"
                  required
                  value={newDivisionName}
                  onChange={(e) => setNewDivisionName(e.target.value)}
                  placeholder={t.divisionsPage.addDivisionPlaceholder}
                  className="min-h-12 flex-1 rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                />
                <button
                  type="submit"
                  disabled={busy || !newDivisionName.trim()}
                  className="inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" />
                  {t.app.add}
                </button>
              </div>
            </form>
          </div>

          {/* Divisions & Units List */}
          {districtDivisions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              {t.divisionsPage.noDivisionsInDistrict}
            </div>
          ) : (
            <div className="space-y-4">
              {districtDivisions.map((div) => {
                const divId = Number(div.id);
                const units = unitsByDivision.get(divId) ?? [];
                const divAppCount = divisionCounts[divId] ?? 0;
                const isEditingDiv = editingDivisionId === divId;

                return (
                  <div
                    key={divId}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                      {isEditingDiv ? (
                        <div className="flex flex-1 flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={editingDivisionName}
                            onChange={(e) =>
                              setEditingDivisionName(e.target.value)
                            }
                            className="min-h-10 flex-1 rounded-xl border border-slate-300 px-3 text-sm text-slate-900 outline-none focus:border-emerald-600"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleRenameDivision(divId)}
                            className="min-h-10 rounded-xl bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            {t.app.save}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingDivisionId(null)}
                            className="min-h-10 rounded-xl border border-slate-300 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            {t.app.cancel}
                          </button>
                        </div>
                      ) : (
                        <>
                          <div>
                            <h2 className="text-base font-bold text-slate-900">
                              {div.name}
                            </h2>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {formatNumber(units.length, locale)}{" "}
                              {t.divisionsPage.unitsCountLabel} ·{" "}
                              {formatNumber(divAppCount, locale)}{" "}
                              {t.divisionsPage.applicationsCountLabel}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingDivisionId(divId);
                                setEditingDivisionName(div.name);
                                clearFeedback();
                              }}
                              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              {t.divisionsPage.renameButton}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleDeleteDivision(divId)}
                              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-60"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              {t.divisionsPage.deleteButton}
                            </button>
                          </div>
                        </>
                      )}
                    </div>

                    <div className="mt-3 space-y-2">
                      {units.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          {t.divisionsPage.noUnitsInDivision}
                        </p>
                      ) : (
                        <div className="grid gap-2 sm:grid-cols-2">
                          {units.map((u) => {
                            const unitId = Number(u.id);
                            const uAppCount = unitCounts[unitId] ?? 0;
                            const isEditingU = editingUnitId === unitId;

                            return (
                              <div
                                key={unitId}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2"
                              >
                                {isEditingU ? (
                                  <div className="flex w-full items-center gap-1.5">
                                    <input
                                      type="text"
                                      value={editingUnitName}
                                      onChange={(e) =>
                                        setEditingUnitName(e.target.value)
                                      }
                                      className="min-h-9 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 outline-none focus:border-emerald-600"
                                    />
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => handleRenameUnit(unitId)}
                                      className="min-h-9 rounded-lg bg-emerald-600 px-2.5 text-xs font-semibold text-white"
                                    >
                                      {t.app.save}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingUnitId(null)}
                                      className="min-h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-700"
                                    >
                                      {t.app.cancel}
                                    </button>
                                  </div>
                                ) : (
                                  <>
                                    <div className="min-w-0">
                                      <p className="truncate text-sm font-medium text-slate-900">
                                        {u.name}
                                      </p>
                                      <p className="text-[11px] text-slate-500">
                                        {formatNumber(uAppCount, locale)}{" "}
                                        {t.divisionsPage.applicationsCountLabel}
                                      </p>
                                    </div>
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        aria-label={t.divisionsPage.renameButton}
                                        onClick={() => {
                                          setEditingUnitId(unitId);
                                          setEditingUnitName(u.name);
                                          clearFeedback();
                                        }}
                                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                                      >
                                        <Pencil className="h-3.5 w-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        aria-label={t.divisionsPage.deleteButton}
                                        disabled={busy}
                                        onClick={() => handleDeleteUnit(unitId)}
                                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50 disabled:opacity-60"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  </>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <form
                        onSubmit={(e) => handleAddUnit(e, divId)}
                        className="mt-3 flex gap-2 pt-1"
                      >
                        <input
                          type="text"
                          value={unitDraftByDivision[divId] ?? ""}
                          onChange={(e) =>
                            setUnitDraftByDivision((prev) => ({
                              ...prev,
                              [divId]: e.target.value,
                            }))
                          }
                          placeholder={t.divisionsPage.addUnitPlaceholder}
                          className="min-h-10 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                        />
                        <button
                          type="submit"
                          disabled={
                            busy || !(unitDraftByDivision[divId] ?? "").trim()
                          }
                          className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-xl border border-emerald-600 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-50"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          {t.divisionsPage.addUnitButton}
                        </button>
                      </form>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Bulk Import Card */}
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-start gap-2.5">
              <FileSpreadsheet className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {t.divisionsPage.bulkImportTitle}
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  {t.divisionsPage.bulkImportSubtitle}
                </p>
              </div>
            </div>

            <textarea
              rows={5}
              value={bulkText}
              onChange={(e) => {
                setBulkText(e.target.value);
                setBulkPreview(null);
              }}
              placeholder={t.divisionsPage.bulkImportPlaceholder}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 font-mono text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
            />

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={busy || !bulkText.trim()}
                onClick={handlePreviewBulkImport}
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                {t.divisionsPage.previewButton}
              </button>

              {bulkPreview && (
                <button
                  type="button"
                  disabled={
                    busy ||
                    (bulkPreview.newDivisions.length === 0 &&
                      bulkPreview.newUnits.length === 0)
                  }
                  onClick={handleConfirmBulkImport}
                  className="min-h-11 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                >
                  {busy
                    ? t.divisionsPage.importing
                    : t.divisionsPage.importButton}
                </button>
              )}
            </div>

            {bulkPreview && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
                <p className="font-semibold text-slate-900">
                  {t.divisionsPage.previewTitle}
                </p>
                <div className="grid gap-2 sm:grid-cols-3 text-xs">
                  <div className="rounded-lg bg-white px-3 py-2 border border-slate-200">
                    <span className="text-slate-500">
                      {t.divisionsPage.willCreateDivisions}:{" "}
                    </span>
                    <span className="font-bold text-emerald-700">
                      {formatNumber(bulkPreview.newDivisions.length, locale)}
                    </span>
                  </div>
                  <div className="rounded-lg bg-white px-3 py-2 border border-slate-200">
                    <span className="text-slate-500">
                      {t.divisionsPage.willCreateUnits}:{" "}
                    </span>
                    <span className="font-bold text-emerald-700">
                      {formatNumber(bulkPreview.newUnits.length, locale)}
                    </span>
                  </div>
                  <div className="rounded-lg bg-white px-3 py-2 border border-slate-200">
                    <span className="text-slate-500">
                      {t.divisionsPage.willSkipDuplicates}:{" "}
                    </span>
                    <span className="font-bold text-slate-700">
                      {formatNumber(bulkPreview.skipped, locale)}
                    </span>
                  </div>
                </div>

                {(bulkPreview.newDivisions.length > 0 ||
                  bulkPreview.newUnits.length > 0) && (
                  <ul className="max-h-40 space-y-1 overflow-y-auto text-xs text-slate-700">
                    {bulkPreview.newDivisions.map((d) => (
                      <li key={`d-${d}`}>
                        + {t.applications.divisionLabel}: <strong>{d}</strong>
                      </li>
                    ))}
                    {bulkPreview.newUnits.map((u, idx) => (
                      <li key={`u-${u.divisionName}-${u.unitName}-${idx}`}>
                        + {t.applications.unitLabel}:{" "}
                        <strong>
                          {u.divisionName} → {u.unitName}
                        </strong>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
