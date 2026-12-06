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
  Plus,
  Save,
  Search,
  Send,
  ShieldCheck,
  User,
} from "lucide-react";
import {
  addApplicationRemarkAction,
  approveBeneficiaryAction,
} from "@/app/(app)/applications/[id]/actions";
import {
  InlineAddAidTypeModal,
  InlineAddDivisionModal,
  InlineAddUnitModal,
} from "@/components/applications/InlineLookupModals";
import { StatusBadge } from "@/components/applications/StatusBadge";
import { useI18n } from "@/components/i18n/I18nProvider";
import { useOfflineSync } from "@/components/pwa/OfflineSyncProvider";
import { findDuplicateBeneficiaries } from "@/lib/applications/duplicates";
import { parsePositiveInt } from "@/lib/applications/filters";
import {
  buildAidTypeLabelMap,
  getAidTypeDisplayName,
  resolveAidTypeLabel,
} from "@/lib/applications/lookups";
import type { Translations } from "@/lib/i18n";
import { compressImageToJpeg } from "@/lib/image/compressImage";
import {
  deleteOfflineDraft,
  getOfflineDraft,
  loadCachedLookups,
  saveCachedLookups,
  saveOfflineDraft,
  type OfflineDraftRecord,
} from "@/lib/offline/db";
import { createClient } from "@/lib/supabase/client";
import type {
  AidType,
  Beneficiary,
  BeneficiaryClientStatus,
  BeneficiaryStatus,
  District,
  Division,
  DuplicateMatchItem,
  TeamLeaderOption,
  Unit,
  UserRole,
} from "@/types/database";

type SaveActionMode = "draft" | "submitted" | "submit_and_approve";

interface FieldErrors {
  teamLeaderId?: string;
  entryReason?: string;
  fullName?: string;
  phone?: string;
  divisionId?: string;
  unitId?: string;
  aidType?: string;
  dateOfBirth?: string;
}

interface ApplicationFormProps {
  userId: string;
  currentRole: UserRole;
  userDistrict?: District | null;
  initialData?: Beneficiary | null;
  initialSignedPhotoUrl?: string | null;
  readOnly?: boolean;
  isSuperAdmin?: boolean;
  teamLeaders?: TeamLeaderOption[];
  initialDivisions?: Division[];
  initialUnits?: Unit[];
  initialAidTypes?: AidType[];
  enteredByAdmin?: boolean;
  canViewIdCard?: boolean;
  backHref?: string;
  localDraftId?: string | null;
}

function normalizeIndianMobile(raw: unknown): string {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return "";
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return digits.slice(1);
  }
  return digits;
}

function isValidIndianMobile(normalized: string): boolean {
  return /^[6-9]\d{9}$/.test(normalized);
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

function FieldLabel({
  htmlFor,
  label,
  required,
  optionalTag,
}: {
  htmlFor?: string;
  label: string;
  required?: boolean;
  optionalTag: string;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-1.5 block text-sm font-medium text-slate-700"
    >
      {label}{" "}
      {required ? (
        <span className="text-red-600" aria-hidden="true">
          *
        </span>
      ) : (
        <span className="text-xs font-normal text-slate-400">
          {optionalTag}
        </span>
      )}
    </label>
  );
}

export function ApplicationForm({
  userId,
  currentRole,
  userDistrict: initialUserDistrict = null,
  initialData = null,
  initialSignedPhotoUrl = null,
  readOnly = false,
  isSuperAdmin = false,
  teamLeaders: initialTeamLeaders = [],
  initialDivisions = [],
  initialUnits = [],
  initialAidTypes = [],
  enteredByAdmin = false,
  canViewIdCard = false,
  backHref = "/applications",
  localDraftId = null,
}: ApplicationFormProps) {
  const router = useRouter();
  const { locale, t } = useI18n();
  const { isOnline } = useOfflineSync();
  const mapDbError = (message?: string | null) =>
    mapApplicationDbError(message, t);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const localObjectUrlRef = useRef<string | null>(null);

  const canAddLookup =
    currentRole === "super_admin" || currentRole === "team_leader";
  const isNewCreation = !initialData;

  const [activeLocalDraftId, setActiveLocalDraftId] = useState<string | null>(
    localDraftId
  );
  const [savedOfflineNotice, setSavedOfflineNotice] = useState(false);

  const [beneficiaryId, setBeneficiaryId] = useState<string | null>(
    initialData?.id ? String(initialData.id) : null
  );
  const [teamLeaders, setTeamLeaders] =
    useState<TeamLeaderOption[]>(initialTeamLeaders);
  const [userDistrict, setUserDistrict] = useState<District | null>(
    initialUserDistrict
  );
  const [teamLeaderId, setTeamLeaderId] = useState(
    String(initialData?.team_leader_id ?? "")
  );
  const [leaderSearch, setLeaderSearch] = useState("");
  const [entryReason, setEntryReason] = useState("");
  const [entryReasonSaved, setEntryReasonSaved] = useState(Boolean(initialData));

  const [divisions, setDivisions] = useState<Division[]>(initialDivisions);
  const [units, setUnits] = useState<Unit[]>(initialUnits);
  const [aidTypes, setAidTypes] = useState<AidType[]>(initialAidTypes);

  const [divisionId, setDivisionId] = useState<string>(
    initialData?.division_id != null ? String(initialData.division_id) : ""
  );
  const [divisionSearch, setDivisionSearch] = useState("");
  const [unitId, setUnitId] = useState<string>(
    initialData?.unit_id != null ? String(initialData.unit_id) : ""
  );
  const [unitSearch, setUnitSearch] = useState("");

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

  const [showAddDivisionModal, setShowAddDivisionModal] = useState(false);
  const [showAddUnitModal, setShowAddUnitModal] = useState(false);
  const [showAddAidTypeModal, setShowAddAidTypeModal] = useState(false);

  const [showSubmitApproveDialog, setShowSubmitApproveDialog] = useState(false);
  const [approvalRemarkInput, setApprovalRemarkInput] = useState("");

  const [savingAction, setSavingAction] = useState<SaveActionMode | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [lookupInfoMessage, setLookupInfoMessage] = useState<string | null>(
    null
  );

  const [duplicateMatches, setDuplicateMatches] = useState<
    DuplicateMatchItem[]
  >([]);
  const [pendingDuplicateAction, setPendingDuplicateAction] =
    useState<SaveActionMode | null>(null);
  const [pendingApprovalRemark, setPendingApprovalRemark] = useState("");

  const [approvedInfo, setApprovedInfo] = useState<{
    id: string;
    idNumber: string;
    remarkWarning?: string | null;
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

  useEffect(() => {
    let active = true;

    async function syncLookupsCache() {
      const hasServerLookups =
        divisions.length > 0 ||
        units.length > 0 ||
        aidTypes.length > 0 ||
        teamLeaders.length > 0;

      if (isOnline && hasServerLookups) {
        await saveCachedLookups({
          userId: String(userId),
          divisions,
          units,
          aidTypes,
          teamLeaders,
          userDistrict,
          cachedAt: new Date().toISOString(),
        }).catch(() => undefined);
        return;
      }

      if (!hasServerLookups || !isOnline) {
        const cached = await loadCachedLookups(String(userId)).catch(
          () => null
        );
        if (!active || !cached) return;

        if (divisions.length === 0 && cached.divisions.length > 0) {
          setDivisions(cached.divisions);
        }
        if (units.length === 0 && cached.units.length > 0) {
          setUnits(cached.units);
        }
        if (aidTypes.length === 0 && cached.aidTypes.length > 0) {
          setAidTypes(cached.aidTypes);
        }
        if (teamLeaders.length === 0 && cached.teamLeaders.length > 0) {
          setTeamLeaders(cached.teamLeaders);
        }
        if (!userDistrict && cached.userDistrict) {
          setUserDistrict(cached.userDistrict);
        }
      }
    }

    void syncLookupsCache();
    return () => {
      active = false;
    };
  }, [userId, isOnline, divisions, units, aidTypes, teamLeaders, userDistrict]);

  useEffect(() => {
    if (!localDraftId || initialData) return;
    let active = true;

    async function hydrateLocalDraft() {
      const draft = await getOfflineDraft(localDraftId!).catch(() => null);
      if (!active || !draft) return;

      setActiveLocalDraftId(draft.localId);
      if (draft.uploadedBeneficiaryId) {
        setBeneficiaryId(draft.uploadedBeneficiaryId);
      }
      if (draft.teamLeaderId) {
        setTeamLeaderId(String(draft.teamLeaderId));
      }
      if (draft.entryReason) {
        setEntryReason(String(draft.entryReason));
      }
      setEntryReasonSaved(Boolean(draft.entryReasonSaved));
      setDivisionId(
        draft.payload.division_id != null
          ? String(draft.payload.division_id)
          : ""
      );
      setUnitId(
        draft.payload.unit_id != null ? String(draft.payload.unit_id) : ""
      );
      setFullName(draft.payload.full_name ?? "");
      setGuardianName(draft.payload.guardian_name ?? "");
      setGender(draft.payload.gender ?? "");
      setDateOfBirth(draft.payload.date_of_birth ?? "");
      setPhone(draft.payload.phone ?? "");
      setAddress(draft.payload.address ?? "");
      setPlace(draft.payload.place ?? "");
      setAidType(draft.payload.aid_type ?? "");
      setNotes(draft.payload.notes ?? "");

      if (draft.photoBlob) {
        if (localObjectUrlRef.current) {
          URL.revokeObjectURL(localObjectUrlRef.current);
        }
        const previewUrl = URL.createObjectURL(draft.photoBlob);
        localObjectUrlRef.current = previewUrl;
        setCompressedBlob(draft.photoBlob);
        setPhotoPreviewUrl(previewUrl);
      }
    }

    void hydrateLocalDraft();
    return () => {
      active = false;
    };
  }, [localDraftId, initialData]);

  const selectedLeader = useMemo(
    () =>
      teamLeaders.find((l) => String(l.id) === String(teamLeaderId)) ?? null,
    [teamLeaders, teamLeaderId]
  );

  const activeDistrictId: number | null = isSuperAdmin
    ? selectedLeader?.district_id != null
      ? Number(selectedLeader.district_id)
      : initialData?.district_id != null
        ? Number(initialData.district_id)
        : null
    : userDistrict?.id != null
      ? Number(userDistrict.id)
      : initialData?.district_id != null
        ? Number(initialData.district_id)
        : null;

  const activeDistrictDisplay: string | null = useMemo(() => {
    if (isSuperAdmin) {
      if (selectedLeader) {
        if (selectedLeader.district_name && selectedLeader.district_code) {
          return `${selectedLeader.district_name} (${selectedLeader.district_code})`;
        }
        return (
          selectedLeader.district_name ||
          selectedLeader.district_code ||
          t.dashboard.notAssigned
        );
      }
      return null;
    }
    if (userDistrict) {
      return `${userDistrict.name} (${userDistrict.code})`;
    }
    return t.dashboard.notAssigned;
  }, [isSuperAdmin, selectedLeader, userDistrict, t.dashboard.notAssigned]);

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

  const filteredDivisions = useMemo(() => {
    if (!activeDistrictId) return [];
    const query = divisionSearch.trim().toLowerCase();
    return divisions.filter((d) => {
      if (Number(d.district_id) !== activeDistrictId) return false;
      if (!query) return true;
      return (
        d.name.toLowerCase().includes(query) || String(d.id) === divisionId
      );
    });
  }, [divisions, activeDistrictId, divisionSearch, divisionId]);

  const parsedSelectedDivisionId = parsePositiveInt(divisionId);

  const filteredUnits = useMemo(() => {
    if (!parsedSelectedDivisionId) return [];
    const query = unitSearch.trim().toLowerCase();
    return units.filter((u) => {
      if (Number(u.division_id) !== parsedSelectedDivisionId) return false;
      if (!query) return true;
      return u.name.toLowerCase().includes(query) || String(u.id) === unitId;
    });
  }, [units, parsedSelectedDivisionId, unitSearch, unitId]);

  const aidTypeLabelMap = useMemo(
    () => buildAidTypeLabelMap(aidTypes, locale),
    [aidTypes, locale]
  );

  const aidTypeOptions = useMemo(() => {
    const hasCurrent =
      Boolean(aidType.trim()) &&
      aidTypes.some(
        (a) => a.name.trim().toLowerCase() === aidType.trim().toLowerCase()
      );
    return { list: aidTypes, includeFallback: Boolean(aidType.trim()) && !hasCurrent };
  }, [aidTypes, aidType]);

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

  const selectedDivisionName = useMemo(() => {
    const parsed = parsePositiveInt(divisionId);
    if (!parsed) return "—";
    return divisions.find((d) => Number(d.id) === parsed)?.name ?? "—";
  }, [divisions, divisionId]);

  const selectedUnitName = useMemo(() => {
    const parsed = parsePositiveInt(unitId);
    if (!parsed) return "—";
    return units.find((u) => Number(u.id) === parsed)?.name ?? "—";
  }, [units, unitId]);

  function clearFieldError(field: keyof FieldErrors) {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const copy = { ...prev };
      delete copy[field];
      return copy;
    });
  }

  function handleLeaderChange(nextLeaderId: string) {
    const nextLeader =
      teamLeaders.find((l) => String(l.id) === nextLeaderId) ?? null;
    const nextDistrictId =
      nextLeader?.district_id != null ? Number(nextLeader.district_id) : null;

    setTeamLeaderId(nextLeaderId);
    clearFieldError("teamLeaderId");

    if (nextDistrictId !== activeDistrictId) {
      setDivisionId("");
      setDivisionSearch("");
      setUnitId("");
      setUnitSearch("");
    }
  }

  function handleDivisionChange(nextDivId: string) {
    setDivisionId(nextDivId);
    setUnitId("");
    setUnitSearch("");
    clearFieldError("divisionId");
    clearFieldError("unitId");
  }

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

  function validateForm(mode: SaveActionMode): {
    ok: boolean;
    cleanPhone: string;
    cleanTeamLeaderId: string;
    cleanEntryReason: string;
    payload?: {
      full_name: string;
      guardian_name: string | null;
      gender: string | null;
      date_of_birth: string | null;
      phone: string | null;
      address: string | null;
      place: string | null;
      division_id: number | null;
      unit_id: number | null;
      aid_type: string | null;
      notes: string | null;
    };
  } {
    const errors: FieldErrors = {};

    const cleanTeamLeaderId = String(teamLeaderId ?? "").trim();
    const cleanEntryReason = String(entryReason ?? "").trim();
    const cleanFullName = String(fullName ?? "").trim();
    const cleanGuardianName = String(guardianName ?? "").trim();
    const cleanGender = String(gender ?? "").trim();
    const cleanDob = String(dateOfBirth ?? "").trim();
    const normalizedPhone = normalizeIndianMobile(phone);
    const cleanAddress = String(address ?? "").trim();
    const cleanPlace = String(place ?? "").trim();
    const parsedDivisionId = parsePositiveInt(divisionId);
    const parsedUnitId = parsePositiveInt(unitId);
    const cleanAidType = String(aidType ?? "").trim();
    const cleanNotes = String(notes ?? "").trim();

    if (isSuperAdmin && !cleanTeamLeaderId) {
      errors.teamLeaderId = t.applications.teamLeaderRequired;
    }

    if (isSuperAdmin && isNewCreation && !entryReasonSaved && !cleanEntryReason) {
      errors.entryReason = t.applications.entryReasonRequired;
    }

    if (!cleanFullName) {
      errors.fullName = t.applications.fullNameRequired;
    }

    if (cleanDob && cleanDob > todayIso) {
      errors.dateOfBirth = t.applications.dobInvalid;
    }

    if (mode !== "draft") {
      if (!normalizedPhone || !isValidIndianMobile(normalizedPhone)) {
        errors.phone = t.applications.indianPhoneInvalid;
      }
      if (!parsedDivisionId) {
        errors.divisionId = t.applications.divisionRequired;
      }
      if (!parsedUnitId) {
        errors.unitId = t.applications.unitRequired;
      }
      if (!cleanAidType) {
        errors.aidType = t.applications.aidTypeRequired;
      }
    }

    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      const firstErr =
        errors.teamLeaderId ||
        errors.entryReason ||
        errors.fullName ||
        errors.phone ||
        errors.divisionId ||
        errors.unitId ||
        errors.aidType ||
        errors.dateOfBirth ||
        t.app.requiredField;
      setError(firstErr);
      return {
        ok: false,
        cleanPhone: normalizedPhone,
        cleanTeamLeaderId,
        cleanEntryReason,
      };
    }

    return {
      ok: true,
      cleanPhone: normalizedPhone,
      cleanTeamLeaderId,
      cleanEntryReason,
      payload: {
        full_name: cleanFullName,
        guardian_name: cleanGuardianName || null,
        gender: cleanGender || null,
        date_of_birth: cleanDob || null,
        phone: normalizedPhone || null,
        address: cleanAddress || null,
        place: cleanPlace || null,
        division_id: parsedDivisionId,
        unit_id: parsedUnitId,
        aid_type: cleanAidType || null,
        notes: cleanNotes || null,
      },
    };
  }

  async function persistDraftOffline(data: {
    cleanTeamLeaderId: string;
    cleanEntryReason: string;
    payload: NonNullable<ReturnType<typeof validateForm>["payload"]>;
  }): Promise<boolean> {
    try {
      const nextLocalId =
        activeLocalDraftId ??
        (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `draft-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

      const existing = activeLocalDraftId
        ? await getOfflineDraft(activeLocalDraftId).catch(() => null)
        : null;
      const nowIso = new Date().toISOString();
      const divName =
        data.payload.division_id != null
          ? divisions.find((d) => Number(d.id) === data.payload.division_id)
              ?.name ?? null
          : null;
      const uName =
        data.payload.unit_id != null
          ? units.find((u) => Number(u.id) === data.payload.unit_id)?.name ??
            null
          : null;

      const record: OfflineDraftRecord = {
        localId: nextLocalId,
        userId: String(userId),
        isSuperAdmin,
        entryReason: isSuperAdmin ? data.cleanEntryReason || null : null,
        entryReasonSaved: existing?.entryReasonSaved ?? false,
        teamLeaderId: isSuperAdmin ? data.cleanTeamLeaderId || null : null,
        payload: data.payload,
        divisionName: divName,
        unitName: uName,
        photoBlob: compressedBlob ?? existing?.photoBlob ?? null,
        uploadedBeneficiaryId: existing?.uploadedBeneficiaryId ?? null,
        syncStatus: "pending",
        lastError: null,
        createdAt: existing?.createdAt ?? nowIso,
        updatedAt: nowIso,
      };

      await saveOfflineDraft(record);
      setActiveLocalDraftId(nextLocalId);
      setSavedOfflineNotice(true);
      setSuccessMessage(t.offline.savedOfflineDraftSuccess);
      return true;
    } catch {
      return false;
    }
  }

  async function handleSave(
    mode: SaveActionMode,
    confirmDuplicate = false,
    approvalRemarkOverride?: string
  ) {
    if (effectiveReadOnly) return;

    setError(null);
    setSuccessMessage(null);
    setSavedOfflineNotice(false);
    setApprovalFailedInfo(null);

    const validation = validateForm(mode);
    if (!validation.ok || !validation.payload) return;

    const browserOnline =
      typeof navigator !== "undefined" ? navigator.onLine : isOnline;

    if (mode !== "draft" && (!isOnline || !browserOnline)) {
      setError(t.offline.submitDisabledOffline);
      return;
    }

    if (mode === "draft" && !beneficiaryId && (!isOnline || !browserOnline)) {
      setSavingAction("draft");
      try {
        const saved = await persistDraftOffline({
          cleanTeamLeaderId: validation.cleanTeamLeaderId,
          cleanEntryReason: validation.cleanEntryReason,
          payload: validation.payload,
        });
        if (!saved) {
          setError(t.app.unexpectedError);
        }
      } finally {
        setSavingAction(null);
      }
      return;
    }

    const approvalRemarkText = String(
      approvalRemarkOverride ?? pendingApprovalRemark ?? ""
    ).trim();

    const targetStatus: BeneficiaryClientStatus =
      mode === "draft" ? "draft" : "submitted";

    const supabase = createClient();
    setSavingAction(mode);

    try {
      if (!confirmDuplicate) {
        try {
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
            setPendingApprovalRemark(approvalRemarkText);
            setSavingAction(null);
            return;
          }
        } catch {
          if (
            mode === "draft" &&
            !beneficiaryId &&
            typeof navigator !== "undefined" &&
            !navigator.onLine
          ) {
            const saved = await persistDraftOffline({
              cleanTeamLeaderId: validation.cleanTeamLeaderId,
              cleanEntryReason: validation.cleanEntryReason,
              payload: validation.payload,
            });
            if (saved) {
              setSavingAction(null);
              return;
            }
          }
        }
      }

      setDuplicateMatches([]);
      setPendingDuplicateAction(null);

      let currentId = beneficiaryId;
      const isNewRecord = !currentId;

      if (!currentId) {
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
          const msg = insertError?.message ?? "";
          const offlineFallback =
            mode === "draft" &&
            ((typeof navigator !== "undefined" && !navigator.onLine) ||
              /failed to fetch|networkerror|load failed/i.test(msg));
          if (offlineFallback) {
            const saved = await persistDraftOffline({
              cleanTeamLeaderId: validation.cleanTeamLeaderId,
              cleanEntryReason: validation.cleanEntryReason,
              payload: validation.payload,
            });
            if (saved) {
              setSavingAction(null);
              return;
            }
          }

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

      let remarkFailureMsg: string | null = null;

      if (isSuperAdmin && !entryReasonSaved && validation.cleanEntryReason) {
        const entryRes = await addApplicationRemarkAction({
          beneficiaryId: currentId,
          kind: "entry_reason",
          remark: validation.cleanEntryReason,
        });
        if (entryRes.ok) {
          setEntryReasonSaved(true);
        } else {
          remarkFailureMsg = entryRes.error || t.app.unexpectedError;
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

      if (activeLocalDraftId) {
        await deleteOfflineDraft(activeLocalDraftId).catch(() => undefined);
        setActiveLocalDraftId(null);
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

        if (approvalRemarkText) {
          const remRes = await addApplicationRemarkAction({
            beneficiaryId: currentId,
            kind: "approval_reason",
            remark: approvalRemarkText,
          });
          if (!remRes.ok) {
            remarkFailureMsg = remRes.error || t.app.unexpectedError;
          }
        }

        setApprovedInfo({
          id: currentId,
          idNumber: approveRes.idNumber ? String(approveRes.idNumber) : "",
          remarkWarning: remarkFailureMsg,
        });
        setPendingApprovalRemark("");
        setApprovalRemarkInput("");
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

  function handleOpenSubmitApprove() {
    setError(null);
    setSuccessMessage(null);
    setSavedOfflineNotice(false);
    setApprovalFailedInfo(null);
    const browserOnline =
      typeof navigator !== "undefined" ? navigator.onLine : isOnline;
    if (!isOnline || !browserOnline) {
      setError(t.offline.submitDisabledOffline);
      return;
    }
    const validation = validateForm("submit_and_approve");
    if (!validation.ok) return;
    setApprovalRemarkInput("");
    setShowSubmitApproveDialog(true);
  }

  return (
    <div className="space-y-5">
      {/* Header */}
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

          {approvedInfo.remarkWarning && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              <span className="font-semibold">
                {t.adminRemarks.remarkSaveFailedAfterApproval}{" "}
              </span>
              <span>{approvedInfo.remarkWarning}</span>
            </div>
          )}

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
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <span>{successMessage}</span>
          </div>
          {savedOfflineNotice && (
            <Link
              href={backHref}
              className="inline-flex min-h-9 items-center rounded-xl border border-emerald-300 bg-white px-3 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
            >
              {t.nav.applications}
            </Link>
          )}
        </div>
      )}

      {lookupInfoMessage && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-medium text-blue-800">
          {lookupInfoMessage}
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
                {t.applications.teamLeaderLabel}{" "}
                <span className="text-red-600">*</span>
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
                disabled={effectiveReadOnly || teamLeaders.length === 0}
                value={teamLeaderId}
                onChange={(e) => handleLeaderChange(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50 disabled:text-slate-600"
              >
                <option value="">{t.applications.teamLeaderSelect}</option>
                {filteredLeaders.map((leader) => (
                  <option key={leader.id} value={String(leader.id)}>
                    {formatLeaderLabel(leader)}
                  </option>
                ))}
              </select>

              {fieldErrors.teamLeaderId && (
                <p className="text-xs font-medium text-red-600">
                  {fieldErrors.teamLeaderId}
                </p>
              )}
            </div>
          )}

          {/* Read-only District (shows automatically once district is known) */}
          {activeDistrictDisplay && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-xs font-medium text-slate-500">
                {t.dashboard.districtLabel}
              </p>
              <p className="mt-0.5 text-sm font-semibold text-slate-900">
                {activeDistrictDisplay}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {t.applications.districtReadOnlyHint}
              </p>
            </div>
          )}

          {/* super_admin required Entry Reason (create only) */}
          {isSuperAdmin && isNewCreation && !effectiveReadOnly && (
            <div>
              <FieldLabel
                htmlFor="app-entry-reason"
                label={t.applications.entryReasonLabel}
                required
                optionalTag={t.applications.optionalTag}
              />
              <textarea
                id="app-entry-reason"
                rows={2}
                value={entryReason}
                onChange={(e) => {
                  setEntryReason(e.target.value);
                  clearFieldError("entryReason");
                }}
                placeholder={t.applications.entryReasonPlaceholder}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
              />
              {fieldErrors.entryReason && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.entryReason}
                </p>
              )}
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
                {t.applications.photoLabel}{" "}
                <span className="text-xs font-normal text-slate-400">
                  {t.applications.optionalTag}
                </span>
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

          {/* Core Required + Optional Fields Grid */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel
                htmlFor="app-full-name"
                label={t.applications.fullNameLabel}
                required
                optionalTag={t.applications.optionalTag}
              />
              <input
                id="app-full-name"
                type="text"
                disabled={effectiveReadOnly}
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  clearFieldError("fullName");
                  if (duplicateMatches.length > 0) {
                    setDuplicateMatches([]);
                    setPendingDuplicateAction(null);
                  }
                }}
                placeholder={t.applications.fullNamePlaceholder}
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50 disabled:text-slate-600"
              />
              {fieldErrors.fullName && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.fullName}
                </p>
              )}
            </div>

            <div>
              <FieldLabel
                htmlFor="app-phone"
                label={t.applications.phoneLabel}
                required
                optionalTag={t.applications.optionalTag}
              />
              <input
                id="app-phone"
                type="tel"
                inputMode="tel"
                disabled={effectiveReadOnly}
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  clearFieldError("phone");
                  if (duplicateMatches.length > 0) {
                    setDuplicateMatches([]);
                    setPendingDuplicateAction(null);
                  }
                }}
                placeholder={t.applications.phonePlaceholder}
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50 disabled:text-slate-600"
              />
              {fieldErrors.phone && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.phone}
                </p>
              )}
            </div>

            {/* Division */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <FieldLabel
                  htmlFor="app-division"
                  label={t.applications.divisionLabel}
                  required
                  optionalTag={t.applications.optionalTag}
                />
                {!effectiveReadOnly && canAddLookup && activeDistrictId && (
                  <button
                    type="button"
                    onClick={() => {
                      setLookupInfoMessage(null);
                      setShowAddDivisionModal(true);
                    }}
                    className="mb-1.5 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {t.applications.addDivisionButton.replace(/^\+\s*/, "")}
                  </button>
                )}
              </div>

              {effectiveReadOnly ? (
                <div className="min-h-12 flex items-center rounded-xl border border-slate-200 bg-slate-50 px-4 text-base text-slate-700">
                  {selectedDivisionName}
                </div>
              ) : (
                <>
                  {!activeDistrictId ? (
                    <p className="min-h-12 flex items-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 text-xs text-slate-500">
                      {t.applications.selectDistrictFirstHint}
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        <input
                          type="search"
                          value={divisionSearch}
                          onChange={(e) => setDivisionSearch(e.target.value)}
                          placeholder={t.applications.divisionSearchPlaceholder}
                          className="min-h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-emerald-600 focus:bg-white"
                        />
                      </div>
                      <select
                        id="app-division"
                        value={divisionId}
                        onChange={(e) => handleDivisionChange(e.target.value)}
                        className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                      >
                        <option value="">
                          {t.applications.divisionSelect}
                        </option>
                        {filteredDivisions.map((d) => (
                          <option key={d.id} value={String(d.id)}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </>
              )}

              {fieldErrors.divisionId && (
                <p className="text-xs font-medium text-red-600">
                  {fieldErrors.divisionId}
                </p>
              )}
            </div>

            {/* Unit */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <FieldLabel
                  htmlFor="app-unit"
                  label={t.applications.unitLabel}
                  required
                  optionalTag={t.applications.optionalTag}
                />
                {!effectiveReadOnly &&
                  canAddLookup &&
                  parsedSelectedDivisionId && (
                    <button
                      type="button"
                      onClick={() => {
                        setLookupInfoMessage(null);
                        setShowAddUnitModal(true);
                      }}
                      className="mb-1.5 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {t.applications.addUnitButton.replace(/^\+\s*/, "")}
                    </button>
                  )}
              </div>

              {effectiveReadOnly ? (
                <div className="min-h-12 flex items-center rounded-xl border border-slate-200 bg-slate-50 px-4 text-base text-slate-700">
                  {selectedUnitName}
                </div>
              ) : (
                <>
                  {!parsedSelectedDivisionId ? (
                    <p className="min-h-12 flex items-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 text-xs text-slate-500">
                      {t.applications.selectDivisionFirstHint}
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        <input
                          type="search"
                          value={unitSearch}
                          onChange={(e) => setUnitSearch(e.target.value)}
                          placeholder={t.applications.unitSearchPlaceholder}
                          className="min-h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-emerald-600 focus:bg-white"
                        />
                      </div>
                      <select
                        id="app-unit"
                        value={unitId}
                        onChange={(e) => {
                          setUnitId(e.target.value);
                          clearFieldError("unitId");
                        }}
                        className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                      >
                        <option value="">{t.applications.unitSelect}</option>
                        {filteredUnits.map((u) => (
                          <option key={u.id} value={String(u.id)}>
                            {u.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </>
              )}

              {fieldErrors.unitId && (
                <p className="text-xs font-medium text-red-600">
                  {fieldErrors.unitId}
                </p>
              )}
            </div>

            {!effectiveReadOnly && !canAddLookup && (
              <p className="sm:col-span-2 text-xs text-slate-500">
                {t.applications.askLeaderForDivisionUnitHint}
              </p>
            )}

            {/* Aid Type */}
            <div className="sm:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <FieldLabel
                  htmlFor="app-aid-type"
                  label={t.applications.aidTypeLabel}
                  required
                  optionalTag={t.applications.optionalTag}
                />
                {!effectiveReadOnly && canAddLookup && (
                  <button
                    type="button"
                    onClick={() => {
                      setLookupInfoMessage(null);
                      setShowAddAidTypeModal(true);
                    }}
                    className="mb-1.5 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {t.applications.addAidTypeButton.replace(/^\+\s*/, "")}
                  </button>
                )}
              </div>

              {effectiveReadOnly ? (
                <div className="min-h-12 flex items-center rounded-xl border border-slate-200 bg-slate-50 px-4 text-base font-medium text-slate-800">
                  {resolveAidTypeLabel(aidType, aidTypeLabelMap)}
                </div>
              ) : (
                <select
                  id="app-aid-type"
                  value={aidType}
                  onChange={(e) => {
                    setAidType(e.target.value);
                    clearFieldError("aidType");
                  }}
                  className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                >
                  <option value="">{t.applications.aidTypeSelect}</option>
                  {aidTypeOptions.list.map((item) => (
                    <option key={item.id} value={item.name}>
                      {getAidTypeDisplayName(item, locale)}
                    </option>
                  ))}
                  {aidTypeOptions.includeFallback && (
                    <option value={aidType}>{aidType}</option>
                  )}
                </select>
              )}

              {fieldErrors.aidType && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.aidType}
                </p>
              )}
            </div>

            {/* Optional Fields */}
            <div>
              <FieldLabel
                htmlFor="app-guardian-name"
                label={t.applications.guardianNameLabel}
                optionalTag={t.applications.optionalTag}
              />
              <input
                id="app-guardian-name"
                type="text"
                disabled={effectiveReadOnly}
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
                placeholder={t.applications.guardianNamePlaceholder}
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50 disabled:text-slate-600"
              />
            </div>

            <div>
              <FieldLabel
                htmlFor="app-gender"
                label={t.applications.genderLabel}
                optionalTag={t.applications.optionalTag}
              />
              <select
                id="app-gender"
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
              <FieldLabel
                htmlFor="app-dob"
                label={t.applications.dobLabel}
                optionalTag={t.applications.optionalTag}
              />
              <input
                id="app-dob"
                type="date"
                max={todayIso}
                disabled={effectiveReadOnly}
                value={dateOfBirth}
                onChange={(e) => {
                  setDateOfBirth(e.target.value);
                  clearFieldError("dateOfBirth");
                  if (duplicateMatches.length > 0) {
                    setDuplicateMatches([]);
                    setPendingDuplicateAction(null);
                  }
                }}
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50 disabled:text-slate-600"
              />
              {fieldErrors.dateOfBirth && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.dateOfBirth}
                </p>
              )}
            </div>

            <div>
              <FieldLabel
                htmlFor="app-place"
                label={t.applications.placeLabel}
                optionalTag={t.applications.optionalTag}
              />
              <input
                id="app-place"
                type="text"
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
            <FieldLabel
              htmlFor="app-address"
              label={t.applications.addressLabel}
              optionalTag={t.applications.optionalTag}
            />
            <textarea
              id="app-address"
              rows={3}
              disabled={effectiveReadOnly}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={t.applications.addressPlaceholder}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50 disabled:text-slate-600"
            />
          </div>

          <div>
            <FieldLabel
              htmlFor="app-notes"
              label={t.applications.notesLabel}
              optionalTag={t.applications.optionalTag}
            />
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
                    handleSave(
                      pendingDuplicateAction ?? "submitted",
                      true,
                      pendingApprovalRemark
                    )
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

          {!effectiveReadOnly && savedOfflineNotice && successMessage && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>{successMessage}</span>
              </div>
              <Link
                href={backHref}
                className="inline-flex min-h-9 items-center rounded-xl border border-emerald-300 bg-white px-3 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
              >
                {t.nav.applications}
              </Link>
            </div>
          )}

          {!effectiveReadOnly && !isOnline && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
              {t.offline.submitDisabledOffline}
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
                  savingAction !== null ||
                  compressingPhoto ||
                  noLeadersForAdmin ||
                  !isOnline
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
                  onClick={handleOpenSubmitApprove}
                  disabled={
                    savingAction !== null ||
                    compressingPhoto ||
                    noLeadersForAdmin ||
                    !isOnline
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

      {/* Inline Add Lookup Modals */}
      {showAddDivisionModal && activeDistrictId && (
        <InlineAddDivisionModal
          districtId={activeDistrictId}
          existingDivisions={divisions}
          onClose={() => setShowAddDivisionModal(false)}
          onSelected={(div, infoMsg) => {
            setDivisions((prev) => {
              if (prev.some((d) => Number(d.id) === Number(div.id))) return prev;
              return [...prev, div].sort((a, b) => a.name.localeCompare(b.name));
            });
            handleDivisionChange(String(div.id));
            setLookupInfoMessage(infoMsg ?? null);
            setShowAddDivisionModal(false);
          }}
        />
      )}

      {showAddUnitModal && parsedSelectedDivisionId && (
        <InlineAddUnitModal
          divisionId={parsedSelectedDivisionId}
          existingUnits={units}
          onClose={() => setShowAddUnitModal(false)}
          onSelected={(u, infoMsg) => {
            setUnits((prev) => {
              if (prev.some((x) => Number(x.id) === Number(u.id))) return prev;
              return [...prev, u].sort((a, b) => a.name.localeCompare(b.name));
            });
            setUnitId(String(u.id));
            clearFieldError("unitId");
            setLookupInfoMessage(infoMsg ?? null);
            setShowAddUnitModal(false);
          }}
        />
      )}

      {showAddAidTypeModal && (
        <InlineAddAidTypeModal
          existingAidTypes={aidTypes}
          onClose={() => setShowAddAidTypeModal(false)}
          onSelected={(item, infoMsg) => {
            setAidTypes((prev) => {
              if (prev.some((a) => Number(a.id) === Number(item.id))) return prev;
              return [...prev, item].sort(
                (a, b) => Number(a.sort_order) - Number(b.sort_order)
              );
            });
            setAidType(item.name);
            clearFieldError("aidType");
            setLookupInfoMessage(infoMsg ?? null);
            setShowAddAidTypeModal(false);
          }}
        />
      )}

      {/* Super Admin Submit & Approve Confirmation Modal (optional Approval Remark) */}
      {showSubmitApproveDialog && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">
              {t.applications.confirmSubmitApproveTitle}
            </h3>
            <p className="text-sm text-slate-600">
              {t.applications.confirmSubmitApproveBody}
            </p>

            <div>
              <label
                htmlFor="submit-approve-remark"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                {t.adminRemarks.approvalRemarkLabel}
              </label>
              <textarea
                id="submit-approve-remark"
                rows={3}
                value={approvalRemarkInput}
                onChange={(e) => setApprovalRemarkInput(e.target.value)}
                placeholder={t.adminRemarks.approvalRemarkPlaceholder}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSubmitApproveDialog(false)}
                className="min-h-10 rounded-xl border border-slate-300 px-4 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                {t.app.cancel}
              </button>
              <button
                type="button"
                disabled={savingAction !== null}
                onClick={() => {
                  const remark = approvalRemarkInput;
                  setShowSubmitApproveDialog(false);
                  handleSave("submit_and_approve", false, remark);
                }}
                className="min-h-10 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {t.applications.submitAndApproveButton}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
