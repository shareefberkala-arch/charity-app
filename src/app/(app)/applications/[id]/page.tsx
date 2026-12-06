import { notFound } from "next/navigation";
import { AdminApplicationReview } from "@/components/applications/AdminApplicationReview";
import { AidHistorySection } from "@/components/applications/AidHistorySection";
import { ApplicationForm } from "@/components/applications/ApplicationForm";
import { findDuplicateBeneficiaries } from "@/lib/applications/duplicates";
import { getActiveTeamLeaders } from "@/lib/applications/leaders";
import {
  buildAidTypeLabelMap,
  loadAidTypes,
  loadDivisions,
  loadUnits,
  resolveAidTypeLabel,
} from "@/lib/applications/lookups";
import { parsePositiveInt } from "@/lib/applications/filters";
import { requireRole } from "@/lib/auth/session";
import { getServerLocale } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import type {
  AidRecordItem,
  ApplicationRemark,
  ApplicationRemarkKind,
  Beneficiary,
  CardEvent,
  CardEventType,
  District,
  Profile,
} from "@/types/database";

async function loadAidHistory(
  supabase: Awaited<ReturnType<typeof createClient>>,
  beneficiaryId: string
): Promise<AidRecordItem[]> {
  const { data: rows } = await supabase
    .from("aid_records")
    .select("*")
    .eq("beneficiary_id", beneficiaryId)
    .order("created_at", { ascending: false });

  const rawRows = (rows as Record<string, unknown>[] | null) ?? [];
  if (rawRows.length === 0) return [];

  const giverIds = Array.from(
    new Set(
      rawRows
        .map((r) => r.given_by)
        .filter((id): id is string => Boolean(id))
        .map((id) => String(id))
    )
  );

  const giverMap = new Map<string, string>();
  if (giverIds.length > 0) {
    const { data: givers } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", giverIds);

    for (const g of givers ?? []) {
      giverMap.set(String(g.id), String(g.full_name ?? ""));
    }
  }

  return rawRows.map((row) => {
    const givenById = row.given_by ? String(row.given_by) : null;
    const rawDate =
      row.given_date ?? row.aid_date ?? row.date ?? row.created_at ?? "";

    return {
      id: String(row.id),
      beneficiary_id: String(row.beneficiary_id ?? beneficiaryId),
      aid_type: String(row.aid_type ?? ""),
      description: row.description != null ? String(row.description) : null,
      amount: Number(row.amount ?? 0),
      date: String(rawDate),
      given_by: givenById,
      given_by_name: givenById ? giverMap.get(givenById) ?? null : null,
      created_at: row.created_at != null ? String(row.created_at) : undefined,
    };
  });
}

export default async function ApplicationDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ edit?: string }>;
}) {
  const [profile, { id }, { edit }, locale] = await Promise.all([
    requireRole(["super_admin", "team_member", "team_leader"]),
    params,
    searchParams,
    getServerLocale(),
  ]);

  const supabase = await createClient();
  const { data } = await supabase
    .from("beneficiaries")
    .select("*")
    .eq("id", String(id))
    .maybeSingle();

  if (!data) {
    notFound();
  }

  const beneficiary = data as Beneficiary;
  const isApproved = beneficiary.status === "approved";

  const signedPhotoPromise = beneficiary.photo_path
    ? supabase.storage
        .from("beneficiary-photos")
        .createSignedUrl(beneficiary.photo_path, 3600)
    : Promise.resolve({ data: null });

  const aidHistoryPromise = isApproved
    ? loadAidHistory(supabase, String(beneficiary.id))
    : Promise.resolve([] as AidRecordItem[]);

  if (profile.role === "super_admin") {
    const enteredByAdmin =
      Boolean(beneficiary.created_by) &&
      String(beneficiary.created_by) === String(profile.id);

    const isEditableStatus =
      beneficiary.status === "draft" ||
      beneficiary.status === "submitted" ||
      beneficiary.status === "returned";

    const canEditAsAdmin = enteredByAdmin && isEditableStatus;
    const openInEditForm =
      canEditAsAdmin &&
      (beneficiary.status === "draft" ||
        beneficiary.status === "returned" ||
        edit === "1");

    if (openInEditForm) {
      const [signedPhotoResult, teamLeaders, divisions, units, aidTypes] =
        await Promise.all([
          signedPhotoPromise,
          getActiveTeamLeaders(supabase),
          loadDivisions(supabase),
          loadUnits(supabase),
          loadAidTypes(supabase, { activeOnly: true }),
        ]);

      return (
        <ApplicationForm
          userId={String(profile.id)}
          currentRole={profile.role}
          userDistrict={profile.district ?? null}
          initialData={beneficiary}
          initialSignedPhotoUrl={signedPhotoResult.data?.signedUrl ?? null}
          isSuperAdmin
          teamLeaders={teamLeaders}
          initialDivisions={divisions}
          initialUnits={units}
          initialAidTypes={aidTypes}
          enteredByAdmin={enteredByAdmin}
          backHref={
            beneficiary.status === "submitted"
              ? `/applications/${beneficiary.id}`
              : "/applications"
          }
        />
      );
    }

    const validDistrictId = parsePositiveInt(beneficiary.district_id);
    const validDivisionId = parsePositiveInt(beneficiary.division_id);
    const validUnitId = parsePositiveInt(beneficiary.unit_id);

    const [
      signedPhotoResult,
      districtResult,
      divisionResult,
      unitResult,
      aidTypes,
      remarksResult,
      cardEventsResult,
      aidRecords,
      possibleDuplicates,
    ] = await Promise.all([
      signedPhotoPromise,
      validDistrictId
        ? supabase
            .from("districts")
            .select("id, name, code")
            .eq("id", validDistrictId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      validDivisionId
        ? supabase
            .from("divisions")
            .select("id, name")
            .eq("id", validDivisionId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      validUnitId
        ? supabase
            .from("units")
            .select("id, name")
            .eq("id", validUnitId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      loadAidTypes(supabase, { activeOnly: false }),
      supabase
        .from("application_remarks")
        .select("id, beneficiary_id, kind, remark, created_by, created_at")
        .eq("beneficiary_id", String(beneficiary.id))
        .order("created_at", { ascending: false }),
      isApproved
        ? supabase
            .from("card_events")
            .select(
              "id, beneficiary_id, event, reason, valid_until, created_by, created_at"
            )
            .eq("beneficiary_id", String(beneficiary.id))
            .order("created_at", { ascending: false })
        : Promise.resolve({ data: [] }),
      aidHistoryPromise,
      findDuplicateBeneficiaries(supabase, {
        fullName: String(beneficiary.full_name ?? ""),
        dateOfBirth: beneficiary.date_of_birth ?? null,
        phone: beneficiary.phone ?? null,
        place: beneficiary.place ?? null,
        excludeId: String(beneficiary.id),
      }),
    ]);

    const rawRemarks = remarksResult.data ?? [];
    const rawCardEvents =
      (cardEventsResult.data as Record<string, unknown>[] | null) ?? [];
    const relatedProfileIds = Array.from(
      new Set(
        [
          beneficiary.created_by,
          beneficiary.team_leader_id,
          ...rawRemarks.map((r) => r.created_by),
          ...rawCardEvents.map((ev) => ev.created_by),
        ]
          .filter((val): val is string => Boolean(val))
          .map((val) => String(val))
      )
    );

    const profilesResult =
      relatedProfileIds.length > 0
        ? await supabase
            .from("profiles")
            .select("id, full_name, phone, email, team_code")
            .in("id", relatedProfileIds)
        : {
            data: [] as Pick<
              Profile,
              "id" | "full_name" | "phone" | "email" | "team_code"
            >[],
          };

    const profileMap = new Map(
      (profilesResult.data ?? []).map((p) => [String(p.id), p])
    );

    const creatorRow = beneficiary.created_by
      ? profileMap.get(String(beneficiary.created_by)) ?? null
      : null;
    const leaderRow = beneficiary.team_leader_id
      ? profileMap.get(String(beneficiary.team_leader_id)) ?? null
      : null;

    const remarks: ApplicationRemark[] = rawRemarks.map((r) => {
      const authorId = r.created_by ? String(r.created_by) : null;
      return {
        id: String(r.id),
        beneficiary_id: String(r.beneficiary_id),
        kind: String(r.kind) as ApplicationRemarkKind,
        remark: String(r.remark ?? ""),
        created_by: authorId,
        created_at: String(r.created_at ?? ""),
        created_by_name: authorId
          ? profileMap.get(authorId)?.full_name ?? null
          : null,
      };
    });

    const cardEvents: CardEvent[] = rawCardEvents.map((ev) => {
      const actorId = ev.created_by ? String(ev.created_by) : null;
      return {
        id: String(ev.id),
        beneficiary_id: String(ev.beneficiary_id ?? beneficiary.id),
        event: String(ev.event) as CardEventType,
        reason: ev.reason != null ? String(ev.reason) : null,
        valid_until: ev.valid_until != null ? String(ev.valid_until) : null,
        created_by: actorId,
        created_at: String(ev.created_at ?? ""),
        created_by_name: actorId
          ? profileMap.get(actorId)?.full_name ?? null
          : null,
      };
    });

    const aidLabelMap = buildAidTypeLabelMap(aidTypes, locale);
    const aidTypeLabel = beneficiary.aid_type
      ? resolveAidTypeLabel(beneficiary.aid_type, aidLabelMap)
      : null;

    return (
      <div className="space-y-6">
        <AdminApplicationReview
          beneficiary={beneficiary}
          signedPhotoUrl={signedPhotoResult.data?.signedUrl ?? null}
          district={(districtResult.data as District | null) ?? null}
          divisionName={
            divisionResult.data?.name ? String(divisionResult.data.name) : null
          }
          unitName={
            unitResult.data?.name ? String(unitResult.data.name) : null
          }
          aidTypeLabel={aidTypeLabel}
          creator={
            creatorRow
              ? {
                  id: String(creatorRow.id),
                  full_name: String(creatorRow.full_name ?? ""),
                  phone: creatorRow.phone ?? null,
                  email: creatorRow.email ?? null,
                }
              : null
          }
          leader={
            leaderRow
              ? {
                  id: String(leaderRow.id),
                  full_name: String(leaderRow.full_name ?? ""),
                  team_code: leaderRow.team_code ?? null,
                }
              : null
          }
          enteredByAdmin={enteredByAdmin}
          canEdit={canEditAsAdmin}
          possibleDuplicates={possibleDuplicates}
          initialRemarks={remarks}
          initialCardEvents={cardEvents}
        />

        {isApproved && (
          <AidHistorySection
            beneficiaryId={String(beneficiary.id)}
            defaultAidType={String(beneficiary.aid_type ?? "")}
            initialRecords={aidRecords}
            canAddRecord
          />
        )}
      </div>
    );
  }

  const isEditable =
    beneficiary.status === "draft" || beneficiary.status === "returned";

  const [signedPhotoResult, aidRecords, divisions, units, aidTypes] =
    await Promise.all([
      signedPhotoPromise,
      aidHistoryPromise,
      loadDivisions(supabase),
      loadUnits(supabase),
      loadAidTypes(supabase, { activeOnly: isEditable }),
    ]);

  return (
    <div className="space-y-6">
      <ApplicationForm
        userId={String(profile.id)}
        currentRole={profile.role}
        userDistrict={profile.district ?? null}
        initialData={beneficiary}
        initialSignedPhotoUrl={signedPhotoResult.data?.signedUrl ?? null}
        initialDivisions={divisions}
        initialUnits={units}
        initialAidTypes={aidTypes}
        readOnly={!isEditable}
        canViewIdCard={profile.role === "team_leader" && isApproved}
      />

      {isApproved && (
        <AidHistorySection
          beneficiaryId={String(beneficiary.id)}
          defaultAidType={String(beneficiary.aid_type ?? "")}
          initialRecords={aidRecords}
          canAddRecord={profile.role === "team_leader"}
        />
      )}
    </div>
  );
}
