"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Lock,
  Save,
  Send,
  User,
} from "lucide-react";
import { StatusBadge } from "@/components/applications/StatusBadge";
import { t } from "@/lib/i18n";
import { compressImageToJpeg } from "@/lib/image/compressImage";
import { createClient } from "@/lib/supabase/client";
import type {
  Beneficiary,
  BeneficiaryClientStatus,
  BeneficiaryStatus,
} from "@/types/database";

interface DuplicateMatch {
  id: string;
  full_name: string;
  status: BeneficiaryStatus;
  phone: string;
}

interface ApplicationFormProps {
  userId: string;
  initialData?: Beneficiary | null;
  initialSignedPhotoUrl?: string | null;
  readOnly?: boolean;
}

function normalizePhone(raw: unknown): string {
  return String(raw ?? "")
    .replace(/[\s\-()]/g, "")
    .trim();
}

function isValidPhone(normalized: string): boolean {
  return /^\+?\d{10,15}$/.test(normalized);
}

export function ApplicationForm({
  userId,
  initialData = null,
  initialSignedPhotoUrl = null,
  readOnly = false,
}: ApplicationFormProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const localObjectUrlRef = useRef<string | null>(null);

  const [beneficiaryId, setBeneficiaryId] = useState<string | null>(
    initialData?.id ? String(initialData.id) : null
  );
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

  const [savingAction, setSavingAction] =
    useState<BeneficiaryClientStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [duplicateMatches, setDuplicateMatches] = useState<DuplicateMatch[]>(
    []
  );

  useEffect(() => {
    return () => {
      if (localObjectUrlRef.current) {
        URL.revokeObjectURL(localObjectUrlRef.current);
      }
    };
  }, []);

  const currentStatus: BeneficiaryStatus = initialData?.status ?? "draft";
  const todayIso = new Date().toISOString().split("T")[0];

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
    const cleanFullName = String(fullName ?? "").trim();
    const cleanGuardianName = String(guardianName ?? "").trim();
    const cleanGender = String(gender ?? "").trim();
    const cleanDob = String(dateOfBirth ?? "").trim();
    const cleanPhone = normalizePhone(phone);
    const cleanAddress = String(address ?? "").trim();
    const cleanPlace = String(place ?? "").trim();
    const cleanAidType = String(aidType ?? "").trim();
    const cleanNotes = String(notes ?? "").trim();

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
      return { ok: false, cleanPhone };
    }

    if (cleanDob > todayIso) {
      setError(t.applications.dobInvalid);
      return { ok: false, cleanPhone };
    }

    if (!isValidPhone(cleanPhone)) {
      setError(t.applications.phoneInvalid);
      return { ok: false, cleanPhone };
    }

    return {
      ok: true,
      cleanPhone,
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

  async function handleSave(
    targetStatus: BeneficiaryClientStatus,
    confirmDuplicate = false
  ) {
    if (readOnly) return;

    setError(null);
    setSuccessMessage(null);

    const validation = validateForm();
    if (!validation.ok || !validation.payload) return;

    const supabase = createClient();
    setSavingAction(targetStatus);

    try {
      // Duplicate phone warning check before submitting.
      if (targetStatus === "submitted" && !confirmDuplicate) {
        let dupQuery = supabase
          .from("beneficiaries")
          .select("id, full_name, status, phone")
          .eq("phone", validation.cleanPhone)
          .limit(5);

        if (beneficiaryId) {
          dupQuery = dupQuery.neq("id", beneficiaryId);
        }

        const { data: matches } = await dupQuery;
        if (matches && matches.length > 0) {
          setDuplicateMatches(matches as DuplicateMatch[]);
          setSavingAction(null);
          return;
        }
      }

      setDuplicateMatches([]);

      let currentId = beneficiaryId;
      const isNewRecord = !currentId;

      if (!currentId) {
        // Always insert as draft first so storage policies allow photo upload under <id>/photo.jpg.
        // Do not send district_id or team_leader_id; DB triggers assign them.
        const { data: inserted, error: insertError } = await supabase
          .from("beneficiaries")
          .insert({
            ...validation.payload,
            status: "draft" as BeneficiaryClientStatus,
            created_by: String(userId),
          })
          .select("id")
          .single();

        if (insertError || !inserted?.id) {
          setError(insertError?.message || t.app.unexpectedError);
          setSavingAction(null);
          return;
        }

        currentId = String(inserted.id);
        setBeneficiaryId(currentId);
      } else {
        const { error: updateError } = await supabase
          .from("beneficiaries")
          .update({
            ...validation.payload,
            ...(targetStatus === "draft" ? { status: "draft" as const } : {}),
          })
          .eq("id", currentId);

        if (updateError) {
          setError(updateError.message || t.app.unexpectedError);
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
          if (isNewRecord) {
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
          setError(pathUpdateError.message || t.app.unexpectedError);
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
          setError(submitError.message || t.app.unexpectedError);
          setSavingAction(null);
          return;
        }
      }

      if (targetStatus === "submitted") {
        setSuccessMessage(t.applications.submittedSuccess);
        router.push("/applications");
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
            href="/applications"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50"
            aria-label={t.applications.backToList}
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
              {readOnly
                ? t.applications.detailTitle
                : initialData
                  ? t.applications.editTitle
                  : t.applications.newTitle}
            </h1>
            {initialData && (
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <StatusBadge status={currentStatus} />
                {initialData.id_number && (
                  <span className="rounded-lg bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                    {t.applications.idNumberLabel}: {initialData.id_number}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {readOnly && (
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

              {!readOnly && (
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
                disabled={readOnly}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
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
                disabled={readOnly}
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
                disabled={readOnly}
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
                disabled={readOnly}
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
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
                disabled={readOnly}
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (duplicateMatches.length > 0) {
                    setDuplicateMatches([]);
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
                disabled={readOnly}
                value={place}
                onChange={(e) => setPlace(e.target.value)}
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
              disabled={readOnly}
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
              disabled={readOnly}
              value={aidType}
              onChange={(e) => setAidType(e.target.value)}
              placeholder={t.applications.aidTypePlaceholder}
              className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50 disabled:text-slate-600"
            />
            {!readOnly && (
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
              disabled={readOnly}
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

          {duplicateMatches.length > 0 && !readOnly && (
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
                  <ul className="mt-2 list-disc space-y-1 pl-5">
                    {duplicateMatches.map((m) => (
                      <li key={m.id}>
                        <span className="font-medium">{m.full_name}</span> (
                        {m.phone} — {t.applications.statuses[m.status] ?? m.status}
                        )
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => handleSave("submitted", true)}
                  disabled={savingAction !== null}
                  className="min-h-11 rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:opacity-60"
                >
                  {savingAction === "submitted"
                    ? t.applications.submitting
                    : t.applications.duplicateConfirmButton}
                </button>
                <button
                  type="button"
                  onClick={() => setDuplicateMatches([])}
                  className="min-h-11 rounded-xl border border-amber-300 bg-white px-4 text-sm font-medium text-amber-900 hover:bg-amber-100"
                >
                  {t.app.cancel}
                </button>
              </div>
            </div>
          )}

          {!readOnly && (
            <div className="flex flex-col gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => handleSave("draft")}
                disabled={savingAction !== null || compressingPhoto}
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
                disabled={savingAction !== null || compressingPhoto}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 text-base font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                {savingAction === "submitted"
                  ? t.applications.submitting
                  : t.applications.submitButton}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
