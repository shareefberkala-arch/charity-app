"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Pencil,
  RotateCcw,
  ShieldCheck,
  User,
  XCircle,
} from "lucide-react";
import {
  approveBeneficiaryAction,
  reviewBeneficiaryAction,
} from "@/app/(app)/applications/[id]/actions";
import { StatusBadge } from "@/components/applications/StatusBadge";
import { t } from "@/lib/i18n";
import type { Beneficiary, District, Profile } from "@/types/database";

interface AdminApplicationReviewProps {
  beneficiary: Beneficiary;
  signedPhotoUrl: string | null;
  district: District | null;
  creator: Pick<Profile, "id" | "full_name" | "phone" | "email"> | null;
  leader: Pick<Profile, "id" | "full_name" | "team_code"> | null;
  enteredByAdmin?: boolean;
  canEdit?: boolean;
}

type PendingAction = "approve" | "returned" | "rejected" | null;

export function AdminApplicationReview({
  beneficiary,
  signedPhotoUrl,
  district,
  creator,
  leader,
  enteredByAdmin = false,
  canEdit = false,
}: AdminApplicationReviewProps) {
  const router = useRouter();

  const [status, setStatus] = useState(beneficiary.status);
  const [idNumber, setIdNumber] = useState<string | null>(
    beneficiary.id_number ?? null
  );
  const [reviewNote, setReviewNote] = useState<string | null>(
    beneficiary.review_note ?? null
  );

  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [noteInput, setNoteInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function handleConfirmApprove() {
    setError(null);
    setSuccessMessage(null);
    setBusy(true);

    const result = await approveBeneficiaryAction(beneficiary.id);
    setBusy(false);

    if (!result.ok) {
      setError(result.error || t.app.unexpectedError);
      return;
    }

    setStatus("approved");
    if (result.idNumber) {
      setIdNumber(result.idNumber);
    }
    setPendingAction(null);
    setSuccessMessage(t.adminReview.approvedSuccess);
    router.refresh();
  }

  async function handleConfirmReview(targetStatus: "returned" | "rejected") {
    const cleanNote = String(noteInput ?? "").trim();
    if (!cleanNote) {
      setError(t.adminReview.noteRequired);
      return;
    }

    setError(null);
    setSuccessMessage(null);
    setBusy(true);

    const result = await reviewBeneficiaryAction(
      beneficiary.id,
      targetStatus,
      cleanNote
    );
    setBusy(false);

    if (!result.ok) {
      setError(result.error || t.app.unexpectedError);
      return;
    }

    setStatus(targetStatus);
    setReviewNote(cleanNote);
    setPendingAction(null);
    setNoteInput("");
    setSuccessMessage(
      targetStatus === "returned"
        ? t.adminReview.returnedSuccess
        : t.adminReview.rejectedSuccess
    );
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/applications"
            aria-label={t.applications.backToList}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
              {beneficiary.full_name}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <StatusBadge status={status} />
              {enteredByAdmin && (
                <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                  <ShieldCheck className="h-3 w-3" />
                  {t.applications.enteredByAdminBadge}
                </span>
              )}
              <span className="text-xs text-slate-500">
                {beneficiary.aid_type}
              </span>
            </div>
          </div>
        </div>

        {canEdit &&
          (status === "draft" ||
            status === "submitted" ||
            status === "returned") && (
            <Link
              href={`/applications/${beneficiary.id}?edit=1`}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Pencil className="h-4 w-4" />
              {t.applications.editApplicationButton}
            </Link>
          )}
      </div>

      {/* Approved ID Number + View ID Card Banner */}
      {status === "approved" && (
        <div className="flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-emerald-900">
              {t.adminReview.approvedBannerTitle}
            </p>
            <p className="mt-1 text-sm text-emerald-800">
              {t.adminReview.approvedBannerBody}{" "}
              <span className="font-mono text-base font-bold text-emerald-950">
                {idNumber || "—"}
              </span>
            </p>
          </div>

          <Link
            href={`/id-cards/${beneficiary.id}`}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700"
          >
            <CreditCard className="h-4 w-4" />
            {t.adminReview.viewIdCardButton}
          </Link>
        </div>
      )}

      {successMessage && status !== "approved" && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          <span>{successMessage}</span>
        </div>
      )}

      {(status === "returned" || status === "rejected") && reviewNote && (
        <div
          className={`rounded-2xl border p-4 text-sm ${
            status === "rejected"
              ? "border-red-200 bg-red-50 text-red-800"
              : "border-amber-200 bg-amber-50 text-amber-900"
          }`}
        >
          <p className="font-semibold">{t.applications.reviewNoteLabel}</p>
          <p className="mt-1 whitespace-pre-wrap">{reviewNote}</p>
        </div>
      )}

      {/* Photo & Core Details */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row">
          <div className="flex h-40 w-32 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
            {signedPhotoUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={signedPhotoUrl}
                alt={beneficiary.full_name}
                className="h-full w-full object-cover"
              />
            ) : (
              <User className="h-12 w-12 text-slate-300" />
            )}
          </div>

          <dl className="grid flex-1 gap-x-6 gap-y-3 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-slate-500">
                {t.applications.fullNameLabel}
              </dt>
              <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                {beneficiary.full_name}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">
                {t.applications.guardianNameLabel}
              </dt>
              <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                {beneficiary.guardian_name}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">
                {t.applications.genderLabel}
              </dt>
              <dd className="mt-0.5 text-sm capitalize text-slate-900">
                {beneficiary.gender}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">
                {t.applications.dobLabel}
              </dt>
              <dd className="mt-0.5 text-sm text-slate-900">
                {beneficiary.date_of_birth}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">
                {t.applications.phoneLabel}
              </dt>
              <dd className="mt-0.5 text-sm font-medium text-slate-900">
                {beneficiary.phone}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">
                {t.applications.placeLabel}
              </dt>
              <dd className="mt-0.5 text-sm text-slate-900">
                {beneficiary.place}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium text-slate-500">
                {t.applications.addressLabel}
              </dt>
              <dd className="mt-0.5 whitespace-pre-wrap text-sm text-slate-900">
                {beneficiary.address}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">
                {t.applications.aidTypeLabel}
              </dt>
              <dd className="mt-0.5 text-sm font-semibold text-emerald-700">
                {beneficiary.aid_type}
              </dd>
            </div>
            {beneficiary.notes && (
              <div className="sm:col-span-2">
                <dt className="text-xs font-medium text-slate-500">
                  {t.applications.notesLabel}
                </dt>
                <dd className="mt-0.5 whitespace-pre-wrap text-sm text-slate-700">
                  {beneficiary.notes}
                </dd>
              </div>
            )}
          </dl>
        </div>
      </div>

      {/* Submission / Team / District Details */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-base font-semibold text-slate-900">
          {t.adminReview.teamInfoTitle}
        </h2>
        <dl className="mt-3 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-3.5">
            <dt className="text-xs font-medium text-slate-500">
              {t.adminReview.submittedByLabel}
            </dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900">
              {creator?.full_name || t.dashboard.notAssigned}
            </dd>
            {creator?.phone && (
              <dd className="text-xs text-slate-500">{creator.phone}</dd>
            )}
          </div>

          <div className="rounded-xl bg-slate-50 p-3.5">
            <dt className="text-xs font-medium text-slate-500">
              {t.adminReview.teamLeaderLabel}
            </dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900">
              {leader?.full_name || t.dashboard.notAssigned}
            </dd>
            {leader?.team_code && (
              <dd className="text-xs font-medium text-emerald-700">
                {t.dashboard.teamCodeLabel}: {leader.team_code}
              </dd>
            )}
          </div>

          <div className="rounded-xl bg-slate-50 p-3.5">
            <dt className="text-xs font-medium text-slate-500">
              {t.adminReview.districtLabel}
            </dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900">
              {district
                ? `${district.name} (${district.code})`
                : t.dashboard.notAssigned}
            </dd>
          </div>
        </dl>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* Review Actions for Submitted Applications */}
      {status === "submitted" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          {!pendingAction ? (
            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setPendingAction("approve");
                }}
                className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white transition hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-4 w-4" />
                {t.adminReview.approveButton}
              </button>

              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setNoteInput("");
                  setPendingAction("returned");
                }}
                className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-amber-400 bg-amber-50 px-5 text-sm font-semibold text-amber-900 transition hover:bg-amber-100"
              >
                <RotateCcw className="h-4 w-4" />
                {t.adminReview.returnButton}
              </button>

              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setNoteInput("");
                  setPendingAction("rejected");
                }}
                className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-red-300 bg-red-50 px-5 text-sm font-semibold text-red-700 transition hover:bg-red-100"
              >
                <XCircle className="h-4 w-4" />
                {t.adminReview.rejectButton}
              </button>
            </div>
          ) : pendingAction === "approve" ? (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {t.adminReview.confirmApproveTitle}
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  {t.adminReview.confirmApproveBody}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleConfirmApprove}
                  className="min-h-12 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  {busy
                    ? t.adminReview.approving
                    : t.adminReview.confirmApproveButton}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setPendingAction(null)}
                  className="min-h-12 rounded-xl border border-slate-300 bg-white px-5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  {t.app.cancel}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {pendingAction === "returned"
                    ? t.adminReview.confirmReturnTitle
                    : t.adminReview.confirmRejectTitle}
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  {pendingAction === "returned"
                    ? t.adminReview.confirmReturnBody
                    : t.adminReview.confirmRejectBody}
                </p>
              </div>

              <div>
                <label
                  htmlFor="review-note"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  {t.adminReview.noteLabel}
                </label>
                <textarea
                  id="review-note"
                  rows={3}
                  required
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder={t.adminReview.notePlaceholder}
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleConfirmReview(pendingAction)}
                  className={`min-h-12 rounded-xl px-5 text-sm font-semibold text-white transition disabled:opacity-60 ${
                    pendingAction === "returned"
                      ? "bg-amber-600 hover:bg-amber-700"
                      : "bg-red-600 hover:bg-red-700"
                  }`}
                >
                  {busy
                    ? pendingAction === "returned"
                      ? t.adminReview.returning
                      : t.adminReview.rejecting
                    : pendingAction === "returned"
                      ? t.adminReview.returnButton
                      : t.adminReview.rejectButton}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setPendingAction(null)}
                  className="min-h-12 rounded-xl border border-slate-300 bg-white px-5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  {t.app.cancel}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
