import { notFound } from "next/navigation";
import { AdminApplicationReview } from "@/components/applications/AdminApplicationReview";
import { ApplicationForm } from "@/components/applications/ApplicationForm";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { Beneficiary, District, Profile } from "@/types/database";

export default async function ApplicationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await requireRole([
    "super_admin",
    "team_member",
    "team_leader",
  ]);
  const { id } = await params;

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

  let signedPhotoUrl: string | null = null;
  if (beneficiary.photo_path) {
    const { data: signedData } = await supabase.storage
      .from("beneficiary-photos")
      .createSignedUrl(beneficiary.photo_path, 3600);
    signedPhotoUrl = signedData?.signedUrl ?? null;
  }

  if (profile.role === "super_admin") {
    let district: District | null = null;
    if (beneficiary.district_id != null) {
      const districtIdNum = Number(beneficiary.district_id);
      if (Number.isInteger(districtIdNum) && districtIdNum > 0) {
        const { data: districtRow } = await supabase
          .from("districts")
          .select("id, name, code")
          .eq("id", districtIdNum)
          .maybeSingle();
        district = (districtRow as District | null) ?? null;
      }
    }

    let creator: Pick<Profile, "id" | "full_name" | "phone" | "email"> | null =
      null;
    if (beneficiary.created_by) {
      const { data: creatorRow } = await supabase
        .from("profiles")
        .select("id, full_name, phone, email")
        .eq("id", String(beneficiary.created_by))
        .maybeSingle();
      creator =
        (creatorRow as Pick<
          Profile,
          "id" | "full_name" | "phone" | "email"
        > | null) ?? null;
    }

    let leader: Pick<Profile, "id" | "full_name" | "team_code"> | null = null;
    if (beneficiary.team_leader_id) {
      const { data: leaderRow } = await supabase
        .from("profiles")
        .select("id, full_name, team_code")
        .eq("id", String(beneficiary.team_leader_id))
        .maybeSingle();
      leader =
        (leaderRow as Pick<
          Profile,
          "id" | "full_name" | "team_code"
        > | null) ?? null;
    }

    return (
      <AdminApplicationReview
        beneficiary={beneficiary}
        signedPhotoUrl={signedPhotoUrl}
        district={district}
        creator={creator}
        leader={leader}
      />
    );
  }

  const isEditable =
    beneficiary.status === "draft" || beneficiary.status === "returned";

  return (
    <ApplicationForm
      userId={String(profile.id)}
      initialData={beneficiary}
      initialSignedPhotoUrl={signedPhotoUrl}
      readOnly={!isEditable}
    />
  );
}
