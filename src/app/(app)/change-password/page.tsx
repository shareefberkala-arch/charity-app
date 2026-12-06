import { ChangePasswordForm } from "@/components/auth/ChangePasswordForm";
import { getCurrentUserProfile } from "@/lib/auth/session";
import { isMfaMandatoryForRole } from "@/lib/config/security";

export default async function ChangePasswordPage() {
  const { profile, mustChangePassword, aal } = await getCurrentUserProfile();
  if (!profile) return null;

  const needsMandatoryMfa =
    isMfaMandatoryForRole(profile.role) && aal.currentLevel !== "aal2";

  return (
    <ChangePasswordForm
      mustChangePassword={mustChangePassword}
      nextHrefAfterChange={needsMandatoryMfa ? "/security" : "/dashboard"}
    />
  );
}
