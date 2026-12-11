import { notFound } from "next/navigation";
import { LicenseAdminView } from "@/components/license/LicenseAdminView";
import { TemporaryErrorScreen } from "@/components/license/TemporaryErrorScreen";
import {
  getCurrentApproverContext,
  getFreshLicenseRow,
  loadAllLicensePaymentClaims,
} from "@/lib/license/server";

export const dynamic = "force-dynamic";

export default async function LicenseAdminPage() {
  const approver = await getCurrentApproverContext();
  if (!approver.isApprover) {
    notFound();
  }

  let license;
  let claims;
  try {
    [license, claims] = await Promise.all([
      getFreshLicenseRow(),
      loadAllLicensePaymentClaims(),
    ]);
  } catch {
    return <TemporaryErrorScreen />;
  }

  return <LicenseAdminView license={license} claims={claims} />;
}
