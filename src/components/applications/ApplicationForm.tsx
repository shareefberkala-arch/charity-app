"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  CreditCard,
  Lock,
  Save,
  Search,
  Send,
  ShieldCheck,
  User,
} from "lucide-react";
import { approveBeneficiaryAction } from "@/app/(app)/applications/[id]/actions";
import { StatusBadge } from "@/components/applications/StatusBadge";
import { useI18n } from "@/components/i18n/I18nProvider";
import { findDuplicateBeneficiaries } from "@/lib/applications/duplicates";
import type { Translations } from "@/lib/i18n";
import { compressImageToJpeg } from "@/lib/image/compressImage";
import { createClient } from "@/lib/supabase/client";
import type {
  Beneficiary,
  BeneficiaryClientStatus,
  BeneficiaryStatus,
  DuplicateMatchItem,
  TeamLeaderOption,
} from "@/types/database";

type SaveActionMode = "draft" | "submitted" | "submit_and_approve";

interface ApplicationFormProps {
  userId: string;
  initialData?: Beneficiary | null;
  initialSignedPhotoUrl?: string | null;
  readOnly?: boolean;
  isSuperAdmin?: boolean;
  teamLeaders?: TeamLeaderOption[];
  enteredByAdmin?: boolean;
  canViewIdCard?: boolean;
  backHref?: string;
}

function normalizePhone(raw: unknown): string {
  return String(raw ?? "")
    .replace(/[\s\-()]/g, "")
    .trim();
}

function isValidPhone(normalized: string): boolean {
  return /^\+?\d{10,15}$/.test(normalized);
}

function formatLeaderLabel(leader: TeamLeaderOption): string {
  const code = String(leader.district_code ?? "").trim();
  const team = String(leader.team_code ?? "").trim();
  const suffix = [code, team].filter(Boolean).join(" - ");
  return suffix ? `${leader.full_name} (${suffix})` : leader.full_name;
}

function mapApplicationDbError(
  message: string | null | undefined,
  t: Translations
): string {
  const msg = String(message ?? "").trim();
  const lower = msg.toLowerCase();

  if (lower.includes("select a team leader for this application")) {
    return t.applications.errors.selectLeader;
  }
  if (lower.includes("invalid or inactive team leader")) {
    return t.applications.errors.invalidOrInactiveLeader;
  }
  if (lower.includes("this team leader has no district assigned")) {
    return t.applications.errors.leaderNoDistrict;
  }

  return msg || t.app.unexpectedError;
}

export function ApplicationForm({
  userId,
  initialData = null,
  initialSignedPhotoUrl = null,
  readOnly = false,
  isSuperAdmin = false,
  teamLeaders = [],
  enteredByAdmin = false,
  canViewIdCard = false,
  backHref = "/applications",
}: ApplicationFormProps) {
  const router = useRouter();
  const { t } = useI18n();
  const mapDbError = (message?: string | null) =>
    mapApplicationDbError(message, t);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const localObjectUrlRef = useRef<string | null>(null);

  const [beneficiaryId, setBeneficiaryId] = useState<string | null>(
    initialData?.id ? String(initialData.id) : null
  );
  const [teamLeaderId, setTeamLeaderId] = useState(
    String(initialData?.team_leader_id ?? "")
  );
  const [leaderSearch, setLeaderSearch] = useState("");
  const [fullName, setFullName] = useState(
    String(initialData?.full_name ?? "")
  );
  const [guardianName, setGuardianName] = useState(
    String(initialData?.guardian_name ?? "")
  );
  const [gender, setGender] = useState(String(initialData?.gender ?? ""));
  const [dateOfBirth, setDateOfBirth] = useState(
    String(initialData?.date_of_birth ?? "")
  );
  const [phone, setPhone] = useState(String(initialData?.phone ?? ""));
  const [address, setAddress] = useState(String(initialData?.address ?? ""));
  const [place, setPlace] = useState(String(initialData?.place ?? ""));
  const [aidType, setAidType] = useState(String(initialData?.aid_type ?? ""));
  const [notes, setNotes] = useState(String(initialData?.notes ?? ""));

  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(
    initialSignedPhotoUrl
  );
  const [compressedBlob, setCompressedBlob] = useState<Blob | null>(null);
  const [compressingPhoto, setCompressingPhoto] = useState(false);

  const [savingAction, setSavingAction] = useState<SaveActionMode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [duplicateMatches, setDuplicateMatches] = useState<
    DuplicateMatchItem[]
  >([]);
  const [pendingDuplicateAction, setPendingDuplicateAction] =
    useState<SaveActionMode | null>(null);
  const [approvedInfo, setApprovedInfo] = useState<{
    id: string;
    idNumber: string;
  } | null>(null);
  const [approvalFailedInfo, setApprovalFailedInfo] = useState<{
    id: string;
    reason: string;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (localObjectUrlRef.current) {
        URL.revokeObjectURL(localObjectUrlRef.current);
      }
    };
  }, []);

  const filteredLeaders = useMemo(() => {
    const query = String(leaderSearch ?? "").trim().toLowerCase();
    if (!query) return teamLeaders;
    return teamLeaders.filter((leader) => {
      const label = formatLeaderLabel(leader).toLowerCase();
      return (
        label.includes(query) || String(leader.id) === String(teamLeaderId)
      );
    });
  }, [teamLeaders, leaderSearch, teamLeaderId]);

  const currentStatus: BeneficiaryStatus = approvedInfo
    ? "approved"
    : approvalFailedInfo
      ? "submitted"
      : initialData?.status ?? "draft";
  const effectiveReadOnly = readOnly || Boolean(approvedInfo);
  const todayIso = new Date().toISOString().split("T")[0];
  const noLeadersForAdmin =
    isSuperAdmin &&
    !effectiveReadOnly &&
    teamLeaders.length === 0 &&
    !initialData?.team_leader_id;

  async function handlePhotoSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setSuccessMessage(null);

    if (!file.type.startsWith("image/")) {
      setError(t.applications.photoInvalidType);
      return;
    }

    setCompressingPhoto(true);
    try {
      const jpegBlob = await compressImageToJpeg(file);
      if (localObjectUrlRef.current) {
        URL.revokeObjectURL(localObjectUrlRef.current);
      }
      const nextUrl = URL.createObjectURL(jpegBlob);
      localObjectUrlRef.current = nextUrl;
      setCompressedBlob(jpegBlob);
      setPhotoPreviewUrl(nextUrl);
    } catch {
      setError(t.applications.photoInvalidType);
    } finally {
      setCompressingPhoto(false);
    }
  }

  function validateForm(): {
    ok: boolean;
    cleanPhone: string;
    cleanTeamLeaderId: string;
    payload?: {
      full_name: string;
      guardian_name: string;
      gender: string;
      date_of_birth: string;
      phone: string;
      address: string;
      place: string;
      aid_type: string;
      notes: string | null;
    };
  } {
    const cleanTeamLeaderId = String(teamLeaderId ?? "").trim();
    const cleanFullName = String(fullName ?? "").trim();
    const cleanGuardianName = String(guardianName ?? "").trim();
    const cleanGender = String(gender ?? "").trim();
    const cleanDob = String(dateOfBirth ?? "").trim();
    const cleanPhone = normalizePhone(phone);
    const cleanAddress = String(address ?? "").trim();
    const cleanPlace = String(place ?? "").trim();
    const cleanAidType = String(aidType ?? "").trim();
    const cleanNotes = String(notes ?? "").trim();

    if (isSuperAdmin && !cleanTeamLeaderId) {
      setError(t.applications.teamLeaderRequired);
      return { ok: false, cleanPhone, cleanTeamLeaderId };
    }

    if (
      !cleanFullName ||
      !cleanGuardianName ||
      !cleanGender ||
      !cleanDob ||
      !cleanPhone ||
      !cleanAddress ||
      !cleanPlace ||
      !cleanAidType
    ) {
      setError(t.app.requiredField);
      return { ok: false, cleanPhone, cleanTeamLeaderId };
    }

    if (cleanDob > todayIso) {
      setError(t.applications.dobInvalid);
      return { ok: false, cleanPhone, cleanTeamLeaderId };
    }

    if (!isValidPhone(cleanPhone)) {
      setError(t.applications.phoneInvalid);
      return { ok: false, cleanPhone, cleanTeamLeaderId };
    }

    return {
      ok: true,
      cleanPhone,
      cleanTeamLeaderId,
      payload: {
        full_name: cleanFullName,
        guardian_name: cleanGuardianName,
        gender: cleanGender,
        date_of_birth: cleanDob,
        phone: cleanPhone,
        address: cleanAddress,
        place: cleanPlace,
        aid_type: cleanAidType,
        notes: cleanNotes || null,
      },
    };
  }

  async function handleSave(mode: SaveActionMode, confirmDuplicate = false) {
    if (effectiveReadOnly) return;

    setError(null);
    setSuccessMessage(null);
    setApprovalFailedInfo(null);

    const validation = validateForm();
    if (!validation.ok || !validation.payload) return;

    const targetStatus: BeneficiaryClientStatus =
      mode === "draft" ? "draft" : "submitted";

    const supabase = createClient();
    setSavingAction(mode);

    try {
      // Check for potential duplicates (phone, name + DOB, name + place) before saving or submitting.
      if (!confirmDuplicate) {
        const matches = await findDuplicateBeneficiaries(supabase, {
          fullName: validation.payload.full_name,
          dateOfBirth: validation.payload.date_of_birth,
          phone: validation.payload.phone,
          place: validation.payload.place,
          excludeId: beneficiaryId,
        });
        if (matches.length > 0) {
          setDuplicateMatches(matches);
          setPendingDuplicateAction(mode);
          setSavingAction(null);
          return;
        }
      }

      setDuplicateMatches([]);
      setPendingDuplicateAction(null);

      let currentId = beneficiaryId;
      const isNewRecord = !currentId;

      if (!currentId) {
        // Always insert as draft first so storage policies allow photo upload under <id>/photo.jpg.
        // Never send district_id; DB triggers set district_id (and created_by for super_admin).
        const insertPayload: Record<string, unknown> = {
          ...validation.payload,
          status: "draft" as BeneficiaryClientStatus,
          ...(isSuperAdmin
            ? { team_leader_id: validation.cleanTeamLeaderId }
            : { created_by: String(userId) }),
        };

        const { data: inserted, error: insertError } = await supabase
          .from("beneficiaries")
          .insert(insertPayload)
          .select("id")
          .single();

        if (insertError || !inserted?.id) {
          setError(mapDbError(insertError?.message));
          setSavingAction(null);
          return;
        }

        currentId = String(inserted.id);
        setBeneficiaryId(currentId);
      } else {
        const updatePayload: Record<string, unknown> = {
          ...validation.payload,
          ...(isSuperAdmin
            ? { team_leader_id: validation.cleanTeamLeaderId }
            : {}),
          ...(targetStatus === "draft" ? { status: "draft" as const } : {}),
        };

        const { error: updateError } = await supabase
          .from("beneficiaries")
          .update(updatePayload)
          .eq("id", currentId);

        if (updateError) {
          setError(mapDbError(updateError.message));
          setSavingAction(null);
          return;
        }
      }

      if (compressedBlob) {
        const storagePath = `${currentId}/photo.jpg`;
        const { error: uploadError } = await supabase.storage
          .from("beneficiary-photos")
          .upload(storagePath, compressedBlob, {
            contentType: "image/jpeg",
            upsert: true,
          });

        if (uploadError) {
          setError(t.applications.photoUploadError);
          setSavingAction(null);
          if (isNewRecord && !isSuperAdmin) {
            router.replace(`/applications/${currentId}`);
          }
          return;
        }

        const { error: pathUpdateError } = await supabase
          .from("beneficiaries")
          .update({
            photo_path: storagePath,
            ...(targetStatus === "submitted"
              ? { status: "submitted" as const }
              : {}),
          })
          .eq("id", currentId);

        if (pathUpdateError) {
          setError(mapDbError(pathUpdateError.message));
          setSavingAction(null);
          return;
        }

        setCompressedBlob(null);
        const { data: signedData } = await supabase.storage
          .from("beneficiary-photos")
          .createSignedUrl(storagePath, 3600);
        if (signedData?.signedUrl) {
          setPhotoPreviewUrl(signedData.signedUrl);
        }
      } else if (targetStatus === "submitted") {
        const { error: submitError } = await supabase
          .from("beneficiaries")
          .update({ status: "submitted" as const })
          .eq("id", currentId);

        if (submitError) {
          setError(mapDbError(submitError.message));
          setSavingAction(null);
          return;
        }
      }

      if (mode === "submit_and_approve") {
        const approveRes = await approveBeneficiaryAction(currentId);
        if (!approveRes.ok) {
          setApprovalFailedInfo({
            id: currentId,
            reason: mapDbError(approveRes.error),
          });
          setSavingAction(null);
          router.refresh();
          return;
        }

        setApprovedInfo({
          id: currentId,
          idNumber: approveRes.idNumber ? String(approveRes.idNumber) : "",
        });
        setSavingAction(null);
        router.refresh();
        return;
      }

      if (targetStatus === "submitted") {
        setSuccessMessage(t.applications.submittedSuccess);
        router.push(
          isSuperAdmin ? `/applications/${currentId}` : "/applications"
        );
        router.refresh();
        return;
      }

      setSuccessMessage(t.applications.draftSavedSuccess);
      if (isNewRecord) {
        router.replace(`/applications/${currentId}`);
      }
      router.refresh();
    } catch {
      setError(t.app.unexpectedError);
    } finally {
      setSavingAction(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href={backHref}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50"
            aria-label={t.applications.backToList}
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
              {effectiveReadOnly
                ? t.applications.detailTitle
                : initialData
                  ? t.applications.editTitle
                  : t.applications.newTitle}
            </h1>
            {(initialData || approvedInfo || enteredByAdmin) && (
              <div className="mt-1 flex flex-wrap items-center gap-2">
                {(initialData || approvedInfo) && (
                  <StatusBadge status={currentStatus} />
                )}
                {enteredByAdmin && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                    <ShieldCheck className="h-3 w-3" />
                    {t.applications.enteredByAdminBadge}
                  </span>
                )}
                {(approvedInfo?.idNumber || initialData?.id_number) && (
                  <span className="rounded-lg bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                    {t.applications.idNumberLabel}:{" "}
                    {approvedInfo?.idNumber || initialData?.id_number}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {canViewIdCard &&
          initialData?.id &&
          initialData.status === "approved" && (
            <Link
              href={`/cards/${initialData.id}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700"
            >
              <CreditCard className="h-4 w-4" />
              {t.adminReview.viewIdCardButton}
            </Link>
          )}
      </div>

      {noLeadersForAdmin && (
        <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="text-sm">
              <p className="font-semibold">
                {t.applications.noTeamLeadersTitle}
              </p>
              <p className="mt-1">{t.applications.noTeamLeadersBody}</p>
            </div>
          </div>
          <Link
            href="/users"
            className="inline-flex min-h-11 items-center rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white transition hover:bg-amber-700"
          >
            {t.applications.goToUsersLink}
          </Link>
        </div>
      )}

      {approvedInfo && (
        <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <p className="text-base font-semibold">
                {t.applications.approvedCreatedTitle}
              </p>
              <p className="mt-1 text-sm text-emerald-800">
                {t.applications.approvedCreatedBody}{" "}
                <span className="font-mono text-base font-bold text-emerald-950">
                  {approvedInfo.idNumber || "—"}
                </span>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href={`/applications/${approvedInfo.id}`}
              className="inline-flex min-h-11 items-center rounded-xl border border-emerald-300 bg-white px-4 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100"
            >
              {t.applications.viewApplicationLink}
            </Link>
            <Link
              href={`/cards/${approvedInfo.id}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700"
            >
              <CreditCard className="h-4 w-4" />
              {t.adminReview.viewIdCardButton}
            </Link>
          </div>
        </div>
      )}

      {approvalFailedInfo && (
        <div
          role="alert"
          className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950"
        >
          <div className="flex items-start gap-2.5 text-sm">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">
                {t.applications.approvalFailedAfterSave}
              </p>
              <p className="mt-1 text-amber-900">{approvalFailedInfo.reason}</p>
            </div>
          </div>
          <Link
            href={`/applications/${approvalFailedInfo.id}`}
            className="inline-flex min-h-11 items-center rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white transition hover:bg-amber-700"
          >
            {t.applications.retryFromApplicationLink}
          </Link>
        </div>
      )}

      {effectiveReadOnly && !approvedInfo && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-slate-100 p-4 text-sm text-slate-700">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
          <span>{t.applications.readOnlyBanner}</span>
        </div>
      )}

      {(currentStatus === "returned" || currentStatus === "rejected") &&
        initialData?.review_note && (
          <div
            className={`rounded-2xl border p-4 text-sm ${
              currentStatus === "rejected"
                ? "border-red-200 bg-red-50 text-red-800"
                : "border-amber-200 bg-amber-50 text-amber-900"
            }`}
          >
            <p className="font-semibold">{t.applications.reviewNoteLabel}</p>
            <p className="mt-1 whitespace-pre-wrap">{initialData.review_note}</p>
          </div>
        )}

      {successMessage && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          <span>{successMessage}</span>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="space-y-5">
          {/* Team Leader Selector (super_admin only) */}
          {isSuperAdmin && (
            <div className="space-y-2 rounded-2xl border border-emerald-100 bg-emerald-50/40 p-4">
              <label
                htmlFor="app-team-leader"
                className="block text-sm font-semibold text-slate-900"
              >
                {t.applications.teamLeaderLabel}
              </label>

              {!effectiveReadOnly && teamLeaders.length > 5 && (
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={leaderSearch}
                    onChange={(e) => setLeaderSearch(e.target.value)}
                    placeholder={t.applications.teamLeaderSearchPlaceholder}
                    className="min-h-11 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>
              )}

              <select
                id="app-team-leader"
                required
                disabled={effectiveReadOnly || teamLeaders.length === 0}
                value={teamLeaderId}
                onChange={(e) => setTeamLeaderId(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50 disabled:text-slate-600"
              >
                <option value="">{t.applications.teamLeaderSelect}</option>
                {filteredLeaders.map((leader) => (
                  <option key={leader.id} value={String(leader.id)}>
                    {formatLeaderLabel(leader)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Photo Upload / Preview */}
          <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center">
            <div className="flex h-28 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white">
              {photoPreviewUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={photoPreviewUrl}
                  alt={t.applications.photoLabel}
                  className="h-full w-full object-cover"
                />
              ) : (
                <User className="h-10 w-10 text-slate-300" />
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-sm font-semibold text-slate-900">
                {t.applications.photoLabel}
              </p>
              <p className="text-xs text-slate-500">
                {t.applications.photoHint}
              </p>

              {!effectiveReadOnly && (
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoSelected}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={compressingPhoto || savingAction !== null}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-60"
                  >
                    <Camera className="h-4 w-4" />
                    {compressingPhoto
                      ? t.applications.photoProcessing
                      : photoPreviewUrl
                        ? t.applications.photoChange
                        : t.applications.photoSelect}
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="app-full-name"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                {t.applications.fullNameLabel}
              </label>
              <input
                id="app-full-name"
                type="text"
                required
                disabled={effectiveReadOnly}
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (duplicateMatches.length > 0) {
                    setDuplicateMatches([]);
                    setPendingDuplicateAction(null);
                  }
                }}
                placeholder={t.applications.fullNamePlaceholder}
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50 disabled:text-slate-600"
              />
            </div>

            <div>
              <label
                htmlFor="app-guardian-name"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                {t.applications.guardianNameLabel}
              </label>
              <input
                id="app-guardian-name"
                type="text"
                required
                disabled={effectiveReadOnly}
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
                placeholder={t.applications.guardianNamePlaceholder}
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50 disabled:text-slate-600"
              />
            </div>

            <div>
              <label
                htmlFor="app-gender"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                {t.applications.genderLabel}
              </label>
              <select
                id="app-gender"
                required
                disabled={effectiveReadOnly}
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50 disabled:text-slate-600"
              >
                <option value="">{t.applications.genderSelect}</option>
                <option value="female">{t.applications.genders.female}</option>
                <option value="male">{t.applications.genders.male}</option>
                <option value="other">{t.applications.genders.other}</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="app-dob"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                {t.applications.dobLabel}
              </label>
              <input
                id="app-dob"
                type="date"
                required
                max={todayIso}
                disabled={effectiveReadOnly}
                value={dateOfBirth}
                onChange={(e) => {
                  setDateOfBirth(e.target.value);
                  if (duplicateMatches.length > 0) {
                    setDuplicateMatches([]);
                    setPendingDuplicateAction(null);
                  }
                }}
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50 disabled:text-slate-600"
              />
            </div>

            <div>
              <label
                htmlFor="app-phone"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                {t.applications.phoneLabel}
              </label>
              <input
                id="app-phone"
                type="tel"
                inputMode="tel"
                required
                disabled={effectiveReadOnly}
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (duplicateMatches.length > 0) {
                    setDuplicateMatches([]);
                    setPendingDuplicateAction(null);
                  }
                }}
                placeholder={t.applications.phonePlaceholder}
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50 disabled:text-slate-600"
              />
            </div>

            <div>
              <label
                htmlFor="app-place"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                {t.applications.placeLabel}
              </label>
              <input
                id="app-place"
                type="text"
                required
                disabled={effectiveReadOnly}
                value={place}
                onChange={(e) => {
                  setPlace(e.target.value);
                  if (duplicateMatches.length > 0) {
                    setDuplicateMatches([]);
                    setPendingDuplicateAction(null);
                  }
                }}
                placeholder={t.applications.placePlaceholder}
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50 disabled:text-slate-600"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="app-address"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              {t.applications.addressLabel}
            </label>
            <textarea
              id="app-address"
              rows={3}
              required
              disabled={effectiveReadOnly}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={t.applications.addressPlaceholder}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50 disabled:text-slate-600"
            />
          </div>

          <div>
            <label
              htmlFor="app-aid-type"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              {t.applications.aidTypeLabel}
            </label>
            <input
              id="app-aid-type"
              type="text"
              required
              disabled={effectiveReadOnly}
              value={aidType}
              onChange={(e) => setAidType(e.target.value)}
              placeholder={t.applications.aidTypePlaceholder}
              className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50 disabled:text-slate-600"
            />
            {!effectiveReadOnly && (
              <div className="mt-2 flex flex-wrap gap-2">
                {t.applications.aidTypePresets.map((preset) => {
                  const active = aidType === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAidType(preset)}
                      className={`min-h-9 rounded-full border px-3 text-xs font-medium transition ${
                        active
                          ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="app-notes"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              {t.applications.notesLabel}
            </label>
            <textarea
              id="app-notes"
              rows={3}
              disabled={effectiveReadOnly}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t.applications.notesPlaceholder}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50 disabled:text-slate-600"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {duplicateMatches.length > 0 && !effectiveReadOnly && (
            <div
              role="alert"
              className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <div className="text-sm">
                  <p className="font-semibold">
                    {t.applications.duplicateTitle}
                  </p>
                  <p className="mt-1">{t.applications.duplicateBody}</p>
                  <ul className="mt-2 space-y-1.5">
                    {duplicateMatches.map((m) => (
                      <li
                        key={m.id}
                        className="rounded-xl border border-amber-200 bg-white/80 px-3 py-2 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">
                            {m.full_name}
                          </span>
                          <StatusBadge status={m.status} />
                        </div>
                        <p className="mt-0.5 text-slate-600">
                          {m.place || "—"}
                          {m.id_number ? ` · ${m.id_number}` : ""}
                        </p>
                        <p className="mt-0.5 font-medium text-amber-800">
                          {m.reasons
                            .map((r) => t.applications.duplicateReasons[r])
                            .join(", ")}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() =>
                    handleSave(pendingDuplicateAction ?? "submitted", true)
                  }
                  disabled={savingAction !== null}
                  className="min-h-11 rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:opacity-60"
                >
                  {savingAction === "submit_and_approve"
                    ? t.applications.submittingAndApproving
                    : savingAction === "submitted"
                      ? t.applications.submitting
                      : savingAction === "draft"
                        ? t.applications.savingDraft
                        : pendingDuplicateAction === "submit_and_approve"
                          ? t.applications.duplicateConfirmApproveButton
                          : pendingDuplicateAction === "draft"
                            ? t.applications.duplicateConfirmDraftButton
                            : t.applications.duplicateConfirmButton}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDuplicateMatches([]);
                    setPendingDuplicateAction(null);
                  }}
                  className="min-h-11 rounded-xl border border-amber-300 bg-white px-4 text-sm font-medium text-amber-900 hover:bg-amber-100"
                >
                  {t.app.cancel}
                </button>
              </div>
            </div>
          )}

          {!effectiveReadOnly && (
            <div className="flex flex-col gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:justify-end">
              {backHref !== "/applications" && (
                <Link
                  href={backHref}
                  className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-base font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  {t.app.cancel}
                </Link>
              )}

              <button
                type="button"
                onClick={() => handleSave("draft")}
                disabled={
                  savingAction !== null || compressingPhoto || noLeadersForAdmin
                }
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 text-base font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {savingAction === "draft"
                  ? t.applications.savingDraft
                  : t.applications.saveDraftButton}
              </button>

              <button
                type="button"
                onClick={() => handleSave("submitted")}
                disabled={
                  savingAction !== null || compressingPhoto || noLeadersForAdmin
                }
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 text-base font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                {savingAction === "submitted"
                  ? t.applications.submitting
                  : t.applications.submitButton}
              </button>

              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => handleSave("submit_and_approve")}
                  disabled={
                    savingAction !== null ||
                    compressingPhoto ||
                    noLeadersForAdmin
                  }
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-6 text-base font-semibold text-white transition hover:bg-emerald-900 disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {savingAction === "submit_and_approve"
                    ? t.applications.submittingAndApproving
                    : t.applications.submitAndApproveButton}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
