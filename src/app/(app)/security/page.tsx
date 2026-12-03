import { SecurityMfaManager } from "@/components/security/SecurityMfaManager";
import { getCurrentUserProfile } from "@/lib/auth/session";

export default async function SecurityPage() {
  const { profile } = await getCurrentUserProfile();
  const isSuperAdmin = profile?.role === "super_admin";

  return <SecurityMfaManager isSuperAdmin={isSuperAdmin} />;
}
