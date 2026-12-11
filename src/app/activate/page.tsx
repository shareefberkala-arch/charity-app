import { redirect } from "next/navigation";
import { ActivateView } from "@/components/license/ActivateView";
import { TemporaryErrorScreen } from "@/components/license/TemporaryErrorScreen";
import { getCurrentUserProfile } from "@/lib/auth/session";
import {
  getLicenseStatus,
  isLicenseApproverEmail,
  loadLatestLicensePaymentClaim,
} from "@/lib/license/server";

function getTodayIstDateString(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function getMinAllowedDateString(todayIso: string): string {
  const [y, m, d] = todayIso.split("-").map(Number);
  const utcMs = Date.UTC(y, m - 1, d) - 90 * 24 * 60 * 60 * 1000;
  return new Date(utcMs).toISOString().slice(0, 10);
}

export default async function ActivatePage() {
  const { email, profile, aal } = await getCurrentUserProfile();

  if (!profile) {
    redirect("/login");
  }

  let licenseState;
  try {
    licenseState = await getLicenseStatus();
  } catch {
    return <TemporaryErrorScreen />;
  }

  if (licenseState.isActive) {
    redirect("/dashboard");
  }

  const isSuperAdmin = profile.role === "super_admin";
  const isApprover =
    aal.currentLevel === "aal2" &&
    isLicenseApproverEmail(email || profile.email);

  const initialClaim = isSuperAdmin
    ? await loadLatestLicensePaymentClaim()
    : null;

  const todayIso = getTodayIstDateString();
  const minDateIso = getMinAllowedDateString(todayIso);

  return (
    <ActivateView
      isSuperAdmin={isSuperAdmin}
      isApprover={isApprover}
      amountPaise={licenseState.license.amount_paise}
      todayIso={todayIso}
      minDateIso={minDateIso}
      initialClaim={initialClaim}
    />
  );
}
