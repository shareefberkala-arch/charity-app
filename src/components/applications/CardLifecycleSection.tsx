"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Ban,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  History,
  Printer,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import {
  cancelCardAction,
  reactivateCardAction,
  renewCardAction,
  reissueCardAction,
  type CardLifecycleActionResult,
} from "@/app/(app)/applications/[id]/actions";
import { useI18n } from "@/components/i18n/I18nProvider";
import {
  addDaysIsoUtc,
  getCardEffectiveState,
  normalizeCardStatus,
  type CardEffectiveState,
} from "@/lib/cards/lifecycle";
import { formatDate, formatDateTime, formatNumber } from "@/lib/i18n";
import type { CardEvent, CardEventType, CardStatus } from "@/types/database";

type ActiveModalMode = "renew" | "reissue" | "cancel" | "reactivate" | null;

interface CardLifecycleSectionProps {
  beneficiaryId: string;
  idNumber: string | null;
  initialCardStatus?: CardStatus | null;
  initialValidUntil?: string | null;
  initialReissueCount?: number | null;
  initialEvents?: CardEvent[];
}

const CARD_STATE_BADGE_STYLES: Record<CardEffectiveState, string> = {
  active: "border-emerald-200 bg-emerald-50 text-emerald-800",
  expiring_soon: "border-amber-300 bg-amber-50 text-amber-900",
  expired: "border-red-200 bg-red-50 text-red-800",
  cancelled: "border-red-300 bg-red-100 text-red-900",
};

const EVENT_BADGE_STYLES: Record<CardEventType, string> = {
  renewed: "border-emerald-200 bg-emerald-50 text-emerald-800",
  reissued: "border-indigo-200 bg-indigo-50 text-indigo-800",
  cancelled: "border-red-200 bg-red-50 text-red-800",
  reactivated: "border-blue-200 bg-blue-50 text-blue-800",
};

export function CardLifecycleSection({
  beneficiaryId,
  idNumber,
  initialCardStatus = "active",
  initialValidUntil = null,
  initialReissueCount = 0,
  initialEvents = [],
}: CardLifecycleSectionProps) {
  const router = useRouter();
  const { locale, t } = useI18n();

  const [cardStatus, setCardStatus] = useState<CardStatus>(
    normalizeCardStatus(initialCardStatus)
  );
  const [validUntil, setValidUntil] = useState<string | null>(
    initialValidUntil ?? null
  );
  const [reissueCount, setReissueCount] = useState<number>(
    Number(initialReissueCount ?? 0)
  );
  const [events, setEvents] = useState<CardEvent[]>(initialEvents);

  useEffect(() => {
    setCardStatus(normalizeCardStatus(initialCardStatus));
  }, [initialCardStatus]);

  useEffect(() => {
    setValidUntil(initialValidUntil ?? null);
  }, [initialValidUntil]);

  useEffect(() => {
    setReissueCount(Number(initialReissueCount ?? 0));
  }, [initialReissueCount]);

  useEffect(() => {
    setEvents(initialEvents);
  }, [initialEvents]);

  const [modalMode, setModalMode] = useState<ActiveModalMode>(null);
  const [dateInput, setDateInput] = useState("");
  const [reasonInput, setReasonInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [promptReprint, setPromptReprint] = useState(false);

  const effectiveState = getCardEffectiveState(cardStatus, validUntil);
  const tomorrowIso = addDaysIsoUtc(1);

  function openModal(mode: Exclude<ActiveModalMode, null>) {
    setError(null);
    setSuccessMessage(null);
    setPromptReprint(false);
    setReasonInput("");
    if (mode === "renew") {
      setDateInput(
        validUntil && validUntil >= tomorrowIso ? validUntil : addDaysIsoUtc(365)
      );
    } else {
      setDateInput("");
    }
    setModalMode(mode);
  }

  function closeModal() {
    if (busy) return;
    setModalMode(null);
    setReasonInput("");
    setDateInput("");
  }

  function applyResult(
    result: CardLifecycleActionResult,
    successText: string,
    reissueCompleted: boolean
  ) {
    if (!result.ok) {
      setError(result.error || t.app.unexpectedError);
      return;
    }

    if (result.cardStatus) {
      setCardStatus(result.cardStatus);
    }
    if (result.cardValidUntil !== undefined) {
      setValidUntil(result.cardValidUntil);
    }
    if (result.cardReissueCount !== undefined) {
      setReissueCount(result.cardReissueCount);
    }
    if (result.events) {
      setEvents(result.events);
    }

    setModalMode(null);
    setReasonInput("");
    setDateInput("");
    setSuccessMessage(successText);
    setPromptReprint(reissueCompleted);
    router.refresh();
  }

  async function handleSubmitAction(e: React.FormEvent) {
    e.preventDefault();
    if (!modalMode) return;

    setError(null);
    setSuccessMessage(null);

    const cleanReason = reasonInput.trim();

    if (modalMode === "renew") {
      const cleanDate = dateInput.trim();
      if (!cleanDate || cleanDate < tomorrowIso) {
        setError(t.cardLifecycle.validUntilFutureError);
        return;
      }
      setBusy(true);
      const res = await renewCardAction({
        beneficiaryId,
        validUntil: cleanDate,
        reason: cleanReason,
      });
      setBusy(false);
      applyResult(res, t.cardLifecycle.renewSuccess, false);
      return;
    }

    if (!cleanReason) {
      setError(t.cardLifecycle.reasonRequiredError);
      return;
    }

    setBusy(true);
    if (modalMode === "reissue") {
      const res = await reissueCardAction({
        beneficiaryId,
        reason: cleanReason,
      });
      setBusy(false);
      applyResult(res, t.cardLifecycle.reissueSuccess, true);
      return;
    }

    if (modalMode === "cancel") {
      const res = await cancelCardAction({
        beneficiaryId,
        reason: cleanReason,
      });
      setBusy(false);
      applyResult(res, t.cardLifecycle.cancelSuccess, false);
      return;
    }

    const res = await reactivateCardAction({
      beneficiaryId,
      reason: cleanReason,
    });
    setBusy(false);
    applyResult(res, t.cardLifecycle.reactivateSuccess, false);
  }

  return (
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <CreditCard className="h-5 w-5" />
          </div>
          <h2 className="text-base font-bold text-slate-900">
            {t.cardLifecycle.sectionTitle}
          </h2>
        </div>

        <span
          className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${
            CARD_STATE_BADGE_STYLES[effectiveState]
          }`}
        >
          {t.cardLifecycle.states[effectiveState]}
        </span>
      </div>

      {/* Card Summary Fields */}
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl bg-slate-50 p-3.5">
          <dt className="text-xs font-medium text-slate-500">
            {t.cardLifecycle.statusLabel}
          </dt>
          <dd className="mt-1 text-sm font-semibold text-slate-900">
            {t.cardLifecycle.states[effectiveState]}
          </dd>
        </div>

        <div className="rounded-xl bg-slate-50 p-3.5">
          <dt className="text-xs font-medium text-slate-500">
            {t.cardLifecycle.validUntilLabel}
          </dt>
          <dd className="mt-1 text-sm font-semibold text-slate-900">
            {validUntil
              ? formatDate(validUntil, locale)
              : t.cardLifecycle.noExpiryValue}
          </dd>
        </div>

        <div className="rounded-xl bg-slate-50 p-3.5">
          <dt className="text-xs font-medium text-slate-500">
            {t.cardLifecycle.idNumberLabel}
          </dt>
          <dd className="mt-1 font-mono text-sm font-bold text-emerald-800">
            {idNumber || "—"}
          </dd>
        </div>

        <div className="rounded-xl bg-slate-50 p-3.5">
          <dt className="text-xs font-medium text-slate-500">
            {t.cardLifecycle.reissueCountLabel}
          </dt>
          <dd className="mt-1 text-sm font-semibold text-slate-900">
            {formatNumber(reissueCount, locale)}
          </dd>
        </div>
      </dl>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
        >
          <div className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <span>{successMessage}</span>
          </div>

          {promptReprint && (
            <Link
              href={`/cards/${beneficiaryId}`}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white transition hover:bg-emerald-800"
            >
              <Printer className="h-4 w-4" />
              {t.cardLifecycle.printCardButton}
            </Link>
          )}
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-2.5">
        {cardStatus !== "cancelled" ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => openModal("renew")}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 text-sm font-semibold text-emerald-900 transition hover:bg-emerald-100 disabled:opacity-60"
            >
              <CalendarClock className="h-4 w-4" />
              {t.cardLifecycle.renewButton}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => openModal("reissue")}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-indigo-300 bg-indigo-50 px-4 text-sm font-semibold text-indigo-900 transition hover:bg-indigo-100 disabled:opacity-60"
            >
              <RefreshCw className="h-4 w-4" />
              {t.cardLifecycle.reissueButton}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => openModal("cancel")}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 text-sm font-semibold text-red-800 transition hover:bg-red-100 disabled:opacity-60"
            >
              <Ban className="h-4 w-4" />
              {t.cardLifecycle.cancelButton}
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => openModal("reactivate")}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
          >
            <RotateCcw className="h-4 w-4" />
            {t.cardLifecycle.reactivateButton}
          </button>
        )}
      </div>

      {/* Inline Action Form / Confirmation */}
      {modalMode && (
        <form
          onSubmit={handleSubmitAction}
          className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5"
        >
          <div className="flex items-start gap-2.5">
            {modalMode === "reissue" || modalMode === "cancel" ? (
              <AlertTriangle
                className={`mt-0.5 h-5 w-5 shrink-0 ${
                  modalMode === "cancel" ? "text-red-600" : "text-amber-600"
                }`}
              />
            ) : (
              <CreditCard className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            )}
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {modalMode === "renew"
                  ? t.cardLifecycle.renewConfirmTitle
                  : modalMode === "reissue"
                    ? t.cardLifecycle.reissueConfirmTitle
                    : modalMode === "cancel"
                      ? t.cardLifecycle.cancelConfirmTitle
                      : t.cardLifecycle.reactivateConfirmTitle}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {modalMode === "renew"
                  ? t.cardLifecycle.renewConfirmBody
                  : modalMode === "reissue"
                    ? t.cardLifecycle.reissueConfirmBody
                    : modalMode === "cancel"
                      ? t.cardLifecycle.cancelConfirmBody
                      : t.cardLifecycle.reactivateConfirmBody}
              </p>
            </div>
          </div>

          {modalMode === "renew" && (
            <div>
              <label
                htmlFor="card-valid-until-input"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                {t.cardLifecycle.validUntilInputLabel}
              </label>
              <input
                id="card-valid-until-input"
                type="date"
                required
                min={tomorrowIso}
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                className="min-h-11 w-full max-w-xs rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="card-lifecycle-reason"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              {modalMode === "renew"
                ? t.cardLifecycle.reasonOptionalLabel
                : t.cardLifecycle.reasonLabel}
            </label>
            <textarea
              id="card-lifecycle-reason"
              rows={2}
              required={modalMode !== "renew"}
              value={reasonInput}
              onChange={(e) => setReasonInput(e.target.value)}
              placeholder={t.cardLifecycle.reasonPlaceholder}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="submit"
              disabled={busy}
              className={`min-h-11 rounded-xl px-4 text-sm font-semibold text-white transition disabled:opacity-60 ${
                modalMode === "cancel"
                  ? "bg-red-600 hover:bg-red-700"
                  : modalMode === "reissue"
                    ? "bg-indigo-600 hover:bg-indigo-700"
                    : "bg-emerald-600 hover:bg-emerald-700"
              }`}
            >
              {busy
                ? t.cardLifecycle.processing
                : modalMode === "renew"
                  ? t.cardLifecycle.renewSubmitButton
                  : modalMode === "reissue"
                    ? t.cardLifecycle.reissueSubmitButton
                    : modalMode === "cancel"
                      ? t.cardLifecycle.cancelSubmitButton
                      : t.cardLifecycle.reactivateSubmitButton}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={closeModal}
              className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              {t.app.cancel}
            </button>
          </div>
        </form>
      )}

      {/* Card History (card_events, newest first) */}
      <div className="space-y-3 border-t border-slate-100 pt-4">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-slate-500" />
          <h3 className="text-sm font-bold text-slate-900">
            {t.cardLifecycle.historyTitle}
          </h3>
        </div>

        {events.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
            {t.cardLifecycle.historyEmpty}
          </div>
        ) : (
          <ul className="space-y-2.5">
            {events.map((ev) => (
              <li
                key={ev.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      EVENT_BADGE_STYLES[ev.event] ??
                      "border-slate-200 bg-slate-100 text-slate-700"
                    }`}
                  >
                    {t.cardLifecycle.events[ev.event] ?? ev.event}
                  </span>
                  <span className="text-xs text-slate-500">
                    {ev.created_by_name || t.dashboard.notAssigned} ·{" "}
                    {formatDateTime(ev.created_at, locale)}
                  </span>
                </div>

                {ev.reason && (
                  <p className="mt-2 whitespace-pre-wrap text-xs text-slate-800">
                    <span className="font-semibold text-slate-600">
                      {t.cardLifecycle.eventReasonLabel}:{" "}
                    </span>
                    {ev.reason}
                  </p>
                )}

                {ev.valid_until && (
                  <p className="mt-1 text-xs text-slate-700">
                    <span className="font-semibold text-slate-600">
                      {t.cardLifecycle.eventValidUntilLabel}:{" "}
                    </span>
                    {formatDate(ev.valid_until, locale)}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
