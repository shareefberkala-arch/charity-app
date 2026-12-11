"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, BadgeCheck, CheckCircle2, Lock, XCircle } from "lucide-react";
import {
  activateWithoutClaimAction,
  approveClaimAction,
  deactivateAppAction,
  rejectClaimAction,
} from "@/app/license-admin/actions";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { OrgLogo } from "@/components/common/OrgLogo";
import { useI18n } from "@/components/i18n/I18nProvider";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { getOrganizationName } from "@/config/organization";
import { formatDate, formatDateTime } from "@/lib/i18n";
import { formatInrFromPaise } from "@/lib/license/format";
import type {
  AppLicenseRecord,
  LicensePaymentRecord,
} from "@/types/database";

interface LicenseAdminViewProps {
  license: AppLicenseRecord;
  claims: LicensePaymentRecord[];
}

export function LicenseAdminView({
  license,
  claims,
}: LicenseAdminViewProps) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const orgName = getOrganizationName(locale);

  const [approveModalClaim, setApproveModalClaim] =
    useState<LicensePaymentRecord | null>(null);
  const [rejectModalClaim, setRejectModalClaim] =
    useState<LicensePaymentRecord | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [showDirectActivateModal, setShowDirectActivateModal] = useState(false);
  const [directActivateNote, setDirectActivateNote] = useState("");
  const [showDeactivateModal, setShowDeactivateModal] = useState(false);
  const [deactivateReason, setDeactivateReason] = useState("");
  const [deactivateConfirmText, setDeactivateConfirmText] = useState("");

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleConfirmApprove() {
    if (!approveModalClaim) return;
    setModalError(null);
    setFeedback(null);

    startTransition(async () => {
      const res = await approveClaimAction(approveModalClaim.id);
      if (!res.ok) {
        setModalError(res.error || t.app.unexpectedError);
        return;
      }
      setApproveModalClaim(null);
      setFeedback({ type: "success", text: t.licenseAdmin.approvedSuccess });
      router.refresh();
    });
  }

  function handleConfirmReject(e: React.FormEvent) {
    e.preventDefault();
    if (!rejectModalClaim) return;
    setModalError(null);
    setFeedback(null);

    if (!rejectNote.trim()) {
      setModalError(t.licenseAdmin.noteRequiredError);
      return;
    }

    startTransition(async () => {
      const res = await rejectClaimAction(rejectModalClaim.id, rejectNote);
      if (!res.ok) {
        setModalError(res.error || t.app.unexpectedError);
        return;
      }
      setRejectModalClaim(null);
      setRejectNote("");
      setFeedback({ type: "success", text: t.licenseAdmin.rejectedSuccess });
      router.refresh();
    });
  }

  function handleConfirmDirectActivate(e: React.FormEvent) {
    e.preventDefault();
    setModalError(null);
    setFeedback(null);

    if (!directActivateNote.trim()) {
      setModalError(t.licenseAdmin.noteRequiredError);
      return;
    }

    startTransition(async () => {
      const res = await activateWithoutClaimAction(directActivateNote);
      if (!res.ok) {
        setModalError(res.error || t.app.unexpectedError);
        return;
      }
      setShowDirectActivateModal(false);
      setDirectActivateNote("");
      setFeedback({ type: "success", text: t.licenseAdmin.activatedSuccess });
      router.refresh();
    });
  }

  function handleConfirmDeactivate(e: React.FormEvent) {
    e.preventDefault();
    setModalError(null);
    setFeedback(null);

    if (!deactivateReason.trim()) {
      setModalError(t.licenseAdmin.noteRequiredError);
      return;
    }

    if (deactivateConfirmText.trim() !== "LOCK") {
      setModalError(t.licenseAdmin.deactivateConfirmMismatch);
      return;
    }

    startTransition(async () => {
      const res = await deactivateAppAction(
        deactivateReason,
        deactivateConfirmText
      );
      if (!res.ok) {
        setModalError(res.error || t.app.unexpectedError);
        return;
      }
      setShowDeactivateModal(false);
      setDeactivateReason("");
      setDeactivateConfirmText("");
      setFeedback({ type: "success", text: t.licenseAdmin.deactivatedSuccess });
      router.refresh();
    });
  }

  const isLicenseActive = license.status === "active";

  return (
    <div className="min-h-screen bg-slate-50 px-3 py-5 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-5xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <OrgLogo sizeClass="h-9 w-9" roundedClass="rounded-xl" />
            <div className="min-w-0">
              <span className="block truncate text-base font-bold text-slate-900">
                {orgName}
              </span>
              <span className="block truncate text-xs text-slate-500">
                {t.licenseAdmin.title}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={isLicenseActive ? "/dashboard" : "/activate"}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
              {isLicenseActive
                ? t.licenseAdmin.backToApp
                : t.licenseAdmin.backToActivation}
            </Link>
            <LanguageSwitcher variant="compact" />
            <SignOutButton />
          </div>
        </header>

        {feedback && (
          <div
            role={feedback.type === "error" ? "alert" : "status"}
            className={`rounded-xl border px-4 py-3 text-sm ${
              feedback.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-700"
            }`}
          >
            {feedback.text}
          </div>
        )}

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                {t.licenseAdmin.licenseCardTitle}
              </h1>
              <p className="mt-0.5 text-sm text-slate-600">
                {t.licenseAdmin.subtitle}
              </p>
            </div>

            {!isLicenseActive && (
              <button
                type="button"
                onClick={() => {
                  setModalError(null);
                  setDirectActivateNote("");
                  setShowDirectActivateModal(true);
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700"
              >
                <BadgeCheck className="h-4 w-4" />
                {t.licenseAdmin.activateWithoutClaimButton}
              </button>
            )}
          </div>

          <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-xs text-slate-500">
                {t.licenseAdmin.statusLabel}
              </dt>
              <dd className="mt-1">
                <span
                  className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    license.status === "active"
                      ? "bg-emerald-100 text-emerald-800"
                      : license.status === "suspended"
                        ? "bg-rose-100 text-rose-800"
                        : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {t.licenseAdmin.statuses[license.status]}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">
                {t.licenseAdmin.amountLabel}
              </dt>
              <dd className="mt-1 font-medium text-slate-900">
                {license.amount_paise != null && license.amount_paise > 0
                  ? formatInrFromPaise(license.amount_paise, locale)
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">
                {t.licenseAdmin.activatedByLabel}
              </dt>
              <dd className="mt-1 font-medium text-slate-900">
                {license.activated_by || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">
                {t.licenseAdmin.activatedByEmailLabel}
              </dt>
              <dd className="mt-1 break-all font-medium text-slate-900">
                {license.activated_by_email || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">
                {t.licenseAdmin.activatedAtLabel}
              </dt>
              <dd className="mt-1 font-medium text-slate-900">
                {formatDateTime(license.activated_at, locale)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">
                {t.licenseAdmin.updatedAtLabel}
              </dt>
              <dd className="mt-1 font-medium text-slate-900">
                {formatDateTime(license.updated_at, locale)}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-slate-500">
                {t.licenseAdmin.noteLabel}
              </dt>
              <dd className="mt-1 text-slate-800">{license.note || "—"}</dd>
            </div>
          </dl>
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-bold text-slate-900">
            {t.licenseAdmin.claimsTitle} ({claims.length})
          </h2>

          {claims.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 shadow-xs">
              {t.licenseAdmin.claimsEmpty}
            </div>
          ) : (
            <div className="space-y-4">
              {claims.map((claim) => {
                const isSubmitted = claim.status === "submitted";
                return (
                  <article
                    key={claim.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            claim.status === "approved"
                              ? "bg-emerald-100 text-emerald-800"
                              : claim.status === "rejected"
                                ? "bg-rose-100 text-rose-800"
                                : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {t.activation.claimStatuses[claim.status]}
                        </span>
                        <span className="text-base font-bold text-slate-900">
                          {formatInrFromPaise(claim.amount_paise, locale)}
                        </span>
                        <span className="font-mono text-xs text-slate-600">
                          {claim.payment_id || "—"}
                        </span>
                      </div>

                      {isSubmitted && (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setModalError(null);
                              setApproveModalClaim(claim);
                            }}
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            {t.licenseAdmin.approveActivateButton}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setModalError(null);
                              setRejectNote("");
                              setRejectModalClaim(claim);
                            }}
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-3.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50"
                          >
                            <XCircle className="h-4 w-4" />
                            {t.licenseAdmin.rejectButton}
                          </button>
                        </div>
                      )}
                    </div>

                    <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
                      <div>
                        <dt className="text-slate-500">
                          {t.licenseAdmin.claimIdLabel}
                        </dt>
                        <dd className="break-all font-mono text-slate-800">
                          {claim.id}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">
                          {t.licenseAdmin.providerLabel}
                        </dt>
                        <dd className="font-medium text-slate-900">
                          {claim.provider || "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">
                          {t.licenseAdmin.orderIdLabel}
                        </dt>
                        <dd className="break-all font-mono text-slate-800">
                          {claim.order_id}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">
                          {t.licenseAdmin.utrLabel}
                        </dt>
                        <dd className="font-mono font-semibold text-slate-900">
                          {claim.payment_id || "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">
                          {t.licenseAdmin.amountPaidLabel}
                        </dt>
                        <dd className="font-medium text-slate-900">
                          {formatInrFromPaise(claim.amount_paise, locale)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">
                          {t.licenseAdmin.payerNameLabel}
                        </dt>
                        <dd className="font-medium text-slate-900">
                          {claim.payer_name || "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">
                          {t.licenseAdmin.paymentDateLabel}
                        </dt>
                        <dd className="font-medium text-slate-900">
                          {formatDate(claim.payment_date, locale)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">
                          {t.licenseAdmin.submittedByLabel}
                        </dt>
                        <dd className="text-slate-800">
                          {claim.created_by_name
                            ? `${claim.created_by_name} (${claim.created_by})`
                            : claim.created_by || "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">
                          {t.licenseAdmin.submittedAtLabel}
                        </dt>
                        <dd className="text-slate-800">
                          {formatDateTime(claim.created_at, locale)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">
                          {t.licenseAdmin.paidAtLabel}
                        </dt>
                        <dd className="text-slate-800">
                          {formatDateTime(claim.paid_at, locale)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">
                          {t.licenseAdmin.reviewedByLabel}
                        </dt>
                        <dd className="break-all text-slate-800">
                          {claim.reviewed_by || "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">
                          {t.licenseAdmin.reviewedAtLabel}
                        </dt>
                        <dd className="text-slate-800">
                          {formatDateTime(claim.reviewed_at, locale)}
                        </dd>
                      </div>
                      <div className="sm:col-span-2 lg:col-span-3">
                        <dt className="text-slate-500">
                          {t.licenseAdmin.noteLabel}
                        </dt>
                        <dd className="text-slate-800">{claim.note || "—"}</dd>
                      </div>
                      <div className="sm:col-span-2 lg:col-span-3">
                        <dt className="text-slate-500">
                          {t.licenseAdmin.reviewNoteLabel}
                        </dt>
                        <dd className="text-slate-800">
                          {claim.review_note || "—"}
                        </dd>
                      </div>
                    </dl>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {isLicenseActive && (
          <section className="rounded-2xl border border-rose-200 bg-rose-50/40 p-5 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-rose-950">
                  {t.licenseAdmin.deactivateSectionTitle}
                </h2>
                <p className="mt-1 text-sm text-rose-800">
                  {t.licenseAdmin.deactivateSectionBody}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setModalError(null);
                  setDeactivateReason("");
                  setDeactivateConfirmText("");
                  setShowDeactivateModal(true);
                }}
                className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-rose-300 bg-rose-600 px-4 text-sm font-semibold text-white transition hover:bg-rose-700"
              >
                <Lock className="h-4 w-4" />
                {t.licenseAdmin.deactivateButton}
              </button>
            </div>
          </section>
        )}
      </div>

      {approveModalClaim && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">
              {t.licenseAdmin.confirmApproveTitle}
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              {t.licenseAdmin.confirmApproveBody}
            </p>
            <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
              <p>
                <strong>{t.licenseAdmin.payerNameLabel}:</strong>{" "}
                {approveModalClaim.payer_name || "—"}
              </p>
              <p className="mt-1">
                <strong>{t.licenseAdmin.amountPaidLabel}:</strong>{" "}
                {formatInrFromPaise(approveModalClaim.amount_paise, locale)}
              </p>
              <p className="mt-1 font-mono">
                <strong>{t.licenseAdmin.utrLabel}:</strong>{" "}
                {approveModalClaim.payment_id || "—"}
              </p>
            </div>
            {modalError && (
              <p role="alert" className="mt-3 text-xs text-rose-600">
                {modalError}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={isPending}
                onClick={() => setApproveModalClaim(null)}
                className="min-h-10 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                {t.app.cancel}
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleConfirmApprove}
                className="min-h-10 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {isPending
                  ? t.licenseAdmin.processing
                  : t.licenseAdmin.confirmApproveAction}
              </button>
            </div>
          </div>
        </div>
      )}

      {rejectModalClaim && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <form
            onSubmit={handleConfirmReject}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <h3 className="text-base font-bold text-slate-900">
              {t.licenseAdmin.confirmRejectTitle}
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              {t.licenseAdmin.confirmRejectBody}
            </p>
            <div className="mt-4">
              <label
                htmlFor="reject-reason"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                {t.licenseAdmin.rejectReasonLabel} *
              </label>
              <textarea
                id="reject-reason"
                rows={3}
                required
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value)}
                placeholder={t.licenseAdmin.rejectReasonPlaceholder}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>
            {modalError && (
              <p role="alert" className="mt-3 text-xs text-rose-600">
                {modalError}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={isPending}
                onClick={() => setRejectModalClaim(null)}
                className="min-h-10 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                {t.app.cancel}
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="min-h-10 rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {isPending
                  ? t.licenseAdmin.processing
                  : t.licenseAdmin.confirmRejectAction}
              </button>
            </div>
          </form>
        </div>
      )}

      {showDirectActivateModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <form
            onSubmit={handleConfirmDirectActivate}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <h3 className="text-base font-bold text-slate-900">
              {t.licenseAdmin.activateWithoutClaimTitle}
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              {t.licenseAdmin.activateWithoutClaimBody}
            </p>
            <div className="mt-4">
              <label
                htmlFor="direct-activate-note"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                {t.licenseAdmin.activateWithoutClaimNoteLabel} *
              </label>
              <textarea
                id="direct-activate-note"
                rows={3}
                required
                value={directActivateNote}
                onChange={(e) => setDirectActivateNote(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>
            {modalError && (
              <p role="alert" className="mt-3 text-xs text-rose-600">
                {modalError}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={isPending}
                onClick={() => setShowDirectActivateModal(false)}
                className="min-h-10 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                {t.app.cancel}
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="min-h-10 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {isPending
                  ? t.licenseAdmin.processing
                  : t.licenseAdmin.activateWithoutClaimConfirm}
              </button>
            </div>
          </form>
        </div>
      )}

      {showDeactivateModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <form
            onSubmit={handleConfirmDeactivate}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <h3 className="text-base font-bold text-rose-950">
              {t.licenseAdmin.deactivateModalTitle}
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              {t.licenseAdmin.deactivateModalBody}
            </p>
            <div className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="deactivate-reason"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  {t.licenseAdmin.deactivateReasonLabel} *
                </label>
                <textarea
                  id="deactivate-reason"
                  rows={3}
                  required
                  value={deactivateReason}
                  onChange={(e) => setDeactivateReason(e.target.value)}
                  placeholder={t.licenseAdmin.deactivateReasonPlaceholder}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="deactivate-confirm-lock"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  {t.licenseAdmin.deactivateConfirmPrompt} *
                </label>
                <input
                  id="deactivate-confirm-lock"
                  type="text"
                  required
                  autoComplete="off"
                  value={deactivateConfirmText}
                  onChange={(e) => setDeactivateConfirmText(e.target.value)}
                  placeholder="LOCK"
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm text-slate-900 outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-600/20"
                />
              </div>
            </div>

            {modalError && (
              <p role="alert" className="mt-3 text-xs text-rose-600">
                {modalError}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={isPending}
                onClick={() => setShowDeactivateModal(false)}
                className="min-h-10 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                {t.app.cancel}
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="min-h-10 rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {isPending
                  ? t.licenseAdmin.processing
                  : t.licenseAdmin.deactivateConfirmAction}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
