import { notFound } from "next/navigation";
import { AdminApplicationReview } from "@/components/applications/AdminApplicationReview";
import { AidHistorySection } from "@/components/applications/AidHistorySection";
import { ApplicationForm } from "@/components/applications/ApplicationForm";
import { findDuplicateBeneficiaries } from "@/lib/applications/duplicates";
import { getActiveTeamLeaders } from "@/lib/applications/leaders";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type {
  AidRecordItem,
  Beneficiary,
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
  const [profile, { id }, { edit }] = await Promise.all([
    requireRole(["super_admin", "team_member", "team_leader"]),
    params,
    searchParams,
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
      const [signedPhotoResult, teamLeaders] = await Promise.all([
        signedPhotoPromise,
        getActiveTeamLeaders(supabase),
      ]);

      return (
        <ApplicationForm
          userId={String(profile.id)}
          initialData={beneficiary}
          initialSignedPhotoUrl={signedPhotoResult.data?.signedUrl ?? null}
          isSuperAdmin
          teamLeaders={teamLeaders}
          enteredByAdmin={enteredByAdmin}
          backHref={
            beneficiary.status === "submitted"
              ? `/applications/${beneficiary.id}`
              : "/applications"
          }
        />
      );
    }

    const districtIdNum =
      beneficiary.district_id != null ? Number(beneficiary.district_id) : null;
    const validDistrictId =
      districtIdNum != null &&
      Number.isInteger(districtIdNum) &&
      districtIdNum > 0
        ? districtIdNum
        : null;

    const relatedProfileIds = Array.from(
      new Set(
        [beneficiary.created_by, beneficiary.team_leader_id]
          .filter((val): val is string => Boolean(val))
          .map((val) => String(val))
      )
    );

    const [
      signedPhotoResult,
      districtResult,
      profilesResult,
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
      relatedProfileIds.length > 0
        ? supabase
            .from("profiles")
            .select("id, full_name, phone, email, team_code")
            .in("id", relatedProfileIds)
        : Promise.resolve({
            data: [] as Pick<
              Profile,
              "id" | "full_name" | "phone" | "email" | "team_code"
            >[],
          }),
      aidHistoryPromise,
      findDuplicateBeneficiaries(supabase, {
        fullName: String(beneficiary.full_name ?? ""),
        dateOfBirth: String(beneficiary.date_of_birth ?? ""),
        phone: String(beneficiary.phone ?? ""),
        place: String(beneficiary.place ?? ""),
        excludeId: String(beneficiary.id),
      }),
    ]);

    const profileMap = new Map(
      (profilesResult.data ?? []).map((p) => [String(p.id), p])
    );

    const creatorRow = beneficiary.created_by
      ? profileMap.get(String(beneficiary.created_by)) ?? null
      : null;
    const leaderRow = beneficiary.team_leader_id
      ? profileMap.get(String(beneficiary.team_leader_id)) ?? null
      : null;

    return (
      <div className="space-y-6">
        <AdminApplicationReview
          beneficiary={beneficiary}
          signedPhotoUrl={signedPhotoResult.data?.signedUrl ?? null}
          district={(districtResult.data as District | null) ?? null}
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

  const [signedPhotoResult, aidRecords] = await Promise.all([
    signedPhotoPromise,
    aidHistoryPromise,
  ]);
  const isEditable =
    beneficiary.status === "draft" || beneficiary.status === "returned";

  return (
    <div className="space-y-6">
      <ApplicationForm
        userId={String(profile.id)}
        initialData={beneficiary}
        initialSignedPhotoUrl={signedPhotoResult.data?.signedUrl ?? null}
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
