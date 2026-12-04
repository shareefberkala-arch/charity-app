import { notFound } from "next/navigation";
import { ApplicationForm } from "@/components/applications/ApplicationForm";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { Beneficiary } from "@/types/database";

export default async function ApplicationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await requireRole(["team_member", "team_leader"]);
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
