import { notFound } from "next/navigation";
import { AdminApplicationReview } from "@/components/applications/AdminApplicationReview";
import { ApplicationForm } from "@/components/applications/ApplicationForm";
import { getActiveTeamLeaders } from "@/lib/applications/leaders";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { Beneficiary, District, Profile } from "@/types/database";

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

  const signedPhotoPromise = beneficiary.photo_path
    ? supabase.storage
        .from("beneficiary-photos")
        .createSignedUrl(beneficiary.photo_path, 3600)
    : Promise.resolve({ data: null });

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

    const [signedPhotoResult, districtResult, profilesResult] =
      await Promise.all([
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
      />
    );
  }

  const signedPhotoResult = await signedPhotoPromise;
  const isEditable =
    beneficiary.status === "draft" || beneficiary.status === "returned";

  return (
    <ApplicationForm
      userId={String(profile.id)}
      initialData={beneficiary}
      initialSignedPhotoUrl={signedPhotoResult.data?.signedUrl ?? null}
      readOnly={!isEditable}
      canViewIdCard={
        profile.role === "team_leader" && beneficiary.status === "approved"
      }
    />
  );
}
