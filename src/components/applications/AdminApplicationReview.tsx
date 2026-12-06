"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AlertTriangle,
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
  addApplicationRemarkAction,
  approveBeneficiaryAction,
  reviewBeneficiaryAction,
} from "@/app/(app)/applications/[id]/actions";
import { CardLifecycleSection } from "@/components/applications/CardLifecycleSection";
import { StatusBadge } from "@/components/applications/StatusBadge";
import { useI18n } from "@/components/i18n/I18nProvider";
import { formatDate, formatDateTime } from "@/lib/i18n";
import type {
  ApplicationRemark,
  ApplicationRemarkKind,
  Beneficiary,
  CardEvent,
  District,
  DuplicateMatchItem,
  Profile,
} from "@/types/database";

interface AdminApplicationReviewProps {
  beneficiary: Beneficiary;
  signedPhotoUrl: string | null;
  district: District | null;
  divisionName: string | null;
  unitName: string | null;
  aidTypeLabel?: string | null;
  creator: Pick<Profile, "id" | "full_name" | "phone" | "email"> | null;
  leader: Pick<Profile, "id" | "full_name" | "team_code"> | null;
  enteredByAdmin?: boolean;
  canEdit?: boolean;
  possibleDuplicates?: DuplicateMatchItem[];
  initialRemarks?: ApplicationRemark[];
  initialCardEvents?: CardEvent[];
}

type PendingAction = "approve" | "returned" | "rejected" | null;

const REMARK_KIND_BADGES: Record<ApplicationRemarkKind, string> = {
  entry_reason: "border-indigo-200 bg-indigo-50 text-indigo-800",
  approval_reason: "border-emerald-200 bg-emerald-50 text-emerald-800",
  note: "border-slate-200 bg-slate-100 text-slate-700",
};

export function AdminApplicationReview({
  beneficiary,
  signedPhotoUrl,
  district,
  divisionName,
  unitName,
  aidTypeLabel = null,
  creator,
  leader,
  enteredByAdmin = false,
  canEdit = false,
  possibleDuplicates = [],
  initialRemarks = [],
  initialCardEvents = [],
}: AdminApplicationReviewProps) {
  const router = useRouter();
  const { locale, t } = useI18n();

  const [status, setStatus] = useState(beneficiary.status);
  const [idNumber, setIdNumber] = useState<string | null>(
    beneficiary.id_number ?? null
  );
  const [reviewNote, setReviewNote] = useState<string | null>(
    beneficiary.review_note ?? null
  );

  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [noteInput, setNoteInput] = useState("");
  const [approvalRemarkInput, setApprovalRemarkInput] = useState("");
  const [remarkWarningAfterApproval, setRemarkWarningAfterApproval] = useState<
    string | null
  >(null);

  const [remarks, setRemarks] = useState<ApplicationRemark[]>(initialRemarks);
  const [newAdminNote, setNewAdminNote] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [noteSuccess, setNoteSuccess] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const displayAidType = aidTypeLabel || beneficiary.aid_type || "—";

  async function handleConfirmApprove() {
    setError(null);
    setSuccessMessage(null);
    setRemarkWarningAfterApproval(null);
    setBusy(true);

    const result = await approveBeneficiaryAction(beneficiary.id);
    if (!result.ok) {
      setBusy(false);
      setError(result.error || t.app.unexpectedError);
      return;
    }

    setStatus("approved");
    if (result.idNumber) {
      setIdNumber(result.idNumber);
    }

    const cleanApprovalRemark = approvalRemarkInput.trim();
    if (cleanApprovalRemark) {
      const remarkRes = await addApplicationRemarkAction({
        beneficiaryId: beneficiary.id,
        kind: "approval_reason",
        remark: cleanApprovalRemark,
      });
      if (remarkRes.ok && remarkRes.remark) {
        setRemarks((prev) => [remarkRes.remark!, ...prev]);
      } else {
        setRemarkWarningAfterApproval(
          remarkRes.error || t.app.unexpectedError
        );
      }
    }

    setBusy(false);
    setPendingAction(null);
    setApprovalRemarkInput("");
    setSuccessMessage(t.adminReview.approvedSuccess);
    router.refresh();
  }

  async function handleAddAdminNote(e: React.FormEvent) {
    e.preventDefault();
    const clean = newAdminNote.trim();
    setNoteError(null);
    setNoteSuccess(null);

    if (!clean) {
      setNoteError(t.adminRemarks.noteRequired);
      return;
    }

    setSavingNote(true);
    const res = await addApplicationRemarkAction({
      beneficiaryId: beneficiary.id,
      kind: "note",
      remark: clean,
    });
    setSavingNote(false);

    if (!res.ok || !res.remark) {
      setNoteError(res.error || t.app.unexpectedError);
      return;
    }

    setRemarks((prev) => [res.remark!, ...prev]);
    setNewAdminNote("");
    setNoteSuccess(t.adminRemarks.noteAddedSuccess);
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
              {possibleDuplicates.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  <AlertTriangle className="h-3 w-3" />
                  {t.applications.possibleDuplicateBadge}
                </span>
              )}
              {enteredByAdmin && (
                <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                  <ShieldCheck className="h-3 w-3" />
                  {t.applications.enteredByAdminBadge}
                </span>
              )}
              <span className="text-xs text-slate-500">
                {displayAidType}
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

      {/* Possible Duplicates Warning for super_admin */}
      {possibleDuplicates.length > 0 && (
        <div className="space-y-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="text-sm">
              <p className="font-semibold">
                {t.applications.possibleDuplicateAdminTitle}
              </p>
              <p className="mt-0.5 text-amber-900">
                {t.applications.possibleDuplicateAdminBody}
              </p>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {possibleDuplicates.map((dup) => (
              <Link
                key={dup.id}
                href={`/applications/${dup.id}`}
                className="rounded-xl border border-amber-200 bg-white p-3 text-xs transition hover:border-amber-400"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">
                    {dup.full_name}
                  </span>
                  <StatusBadge status={dup.status} />
                </div>
                <p className="mt-1 text-slate-600">
                  {dup.place || "—"}
                  {dup.id_number ? ` · ${dup.id_number}` : ""}
                </p>
                <p className="mt-1 font-medium text-amber-800">
                  {dup.reasons
                    .map((r) => t.applications.duplicateReasons[r])
                    .join(", ")}
                </p>
              </Link>
            ))}
          </div>
        </div>
      )}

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
            href={`/cards/${beneficiary.id}`}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700"
          >
            <CreditCard className="h-4 w-4" />
            {t.adminReview.viewIdCardButton}
          </Link>
        </div>
      )}

      {remarkWarningAfterApproval && (
        <div
          role="alert"
          className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <span className="font-semibold">
            {t.adminRemarks.remarkSaveFailedAfterApproval}{" "}
          </span>
          <span>{remarkWarningAfterApproval}</span>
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
                {beneficiary.guardian_name || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">
                {t.applications.genderLabel}
              </dt>
              <dd className="mt-0.5 text-sm text-slate-900">
                {beneficiary.gender
                  ? t.applications.genders[
                      beneficiary.gender as keyof typeof t.applications.genders
                    ] ?? beneficiary.gender
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">
                {t.applications.dobLabel}
              </dt>
              <dd className="mt-0.5 text-sm text-slate-900">
                {beneficiary.date_of_birth
                  ? formatDate(beneficiary.date_of_birth, locale)
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">
                {t.applications.phoneLabel}
              </dt>
              <dd className="mt-0.5 text-sm font-medium text-slate-900">
                {beneficiary.phone || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">
                {t.applications.placeLabel}
              </dt>
              <dd className="mt-0.5 text-sm text-slate-900">
                {beneficiary.place || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">
                {t.applications.divisionLabel}
              </dt>
              <dd className="mt-0.5 text-sm font-medium text-slate-900">
                {divisionName || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">
                {t.applications.unitLabel}
              </dt>
              <dd className="mt-0.5 text-sm font-medium text-slate-900">
                {unitName || "—"}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium text-slate-500">
                {t.applications.addressLabel}
              </dt>
              <dd className="mt-0.5 whitespace-pre-wrap text-sm text-slate-900">
                {beneficiary.address || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">
                {t.applications.aidTypeLabel}
              </dt>
              <dd className="mt-0.5 text-sm font-semibold text-emerald-700">
                {displayAidType}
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
              <div>
                <label
                  htmlFor="approval-remark"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  {t.adminRemarks.approvalRemarkLabel}
                </label>
                <textarea
                  id="approval-remark"
                  rows={2}
                  value={approvalRemarkInput}
                  onChange={(e) => setApprovalRemarkInput(e.target.value)}
                  placeholder={t.adminRemarks.approvalRemarkPlaceholder}
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                />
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
                  onClick={() => {
                    setPendingAction(null);
                    setApprovalRemarkInput("");
                  }}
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

      {status === "approved" && (
        <CardLifecycleSection
          beneficiaryId={String(beneficiary.id)}
          idNumber={idNumber}
          initialCardStatus={beneficiary.card_status}
          initialValidUntil={beneficiary.card_valid_until}
          initialReissueCount={beneficiary.card_reissue_count}
          initialEvents={initialCardEvents}
        />
      )}

      {/* Admin-only Append-only Remarks Section */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-base font-bold text-slate-900">
            {t.adminRemarks.remarksSectionTitle}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {t.adminRemarks.remarksSectionSubtitle}
          </p>
        </div>

        <form onSubmit={handleAddAdminNote} className="space-y-2.5">
          <label
            htmlFor="admin-add-note"
            className="block text-xs font-medium text-slate-700"
          >
            {t.adminRemarks.addNoteLabel}
          </label>
          <textarea
            id="admin-add-note"
            rows={2}
            value={newAdminNote}
            onChange={(e) => setNewAdminNote(e.target.value)}
            placeholder={t.adminRemarks.addNotePlaceholder}
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
          />

          {noteError && (
            <p className="text-xs font-medium text-red-600">{noteError}</p>
          )}
          {noteSuccess && (
            <p className="text-xs font-medium text-emerald-700">
              {noteSuccess}
            </p>
          )}

          <button
            type="submit"
            disabled={savingNote}
            className="inline-flex min-h-10 items-center rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
          >
            {savingNote
              ? t.adminRemarks.addingNote
              : t.adminRemarks.addNoteButton}
          </button>
        </form>

        {remarks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
            {t.adminRemarks.remarksEmpty}
          </div>
        ) : (
          <ul className="space-y-2.5">
            {remarks.map((item) => (
              <li
                key={item.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      REMARK_KIND_BADGES[item.kind] ?? REMARK_KIND_BADGES.note
                    }`}
                  >
                    {t.adminRemarks.kinds[item.kind] ?? item.kind}
                  </span>
                  <span className="text-xs text-slate-500">
                    {item.created_by_name || t.dashboard.notAssigned} ·{" "}
                    {formatDateTime(item.created_at, locale)}
                  </span>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm text-slate-800">
                  {item.remark}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
