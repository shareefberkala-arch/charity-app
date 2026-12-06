import { SecurityMfaManager } from "@/components/security/SecurityMfaManager";
import { getCurrentUserProfile } from "@/lib/auth/session";
import { isMfaMandatoryForRole } from "@/lib/config/security";

export default async function SecurityPage() {
  const { profile } = await getCurrentUserProfile();
  const isMandatoryMfa = isMfaMandatoryForRole(profile?.role);

  return <SecurityMfaManager isMandatoryMfa={isMandatoryMfa} />;
}
