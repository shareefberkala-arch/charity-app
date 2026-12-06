import type { UserRole } from "@/types/database";

export const securityConfig = {
  /**
   * Roles that must enroll in TOTP two-step verification before using the app.
   */
  mandatoryMfaRoles: ["super_admin", "team_leader"] as readonly UserRole[],
  inactivityTimeoutMinutes: 30,
  inactivityWarningMinutes: 28,
  minPasswordLength: 10,
} as const;

export function isMfaMandatoryForRole(
  role: UserRole | string | null | undefined
): boolean {
  if (!role) return false;
  return (securityConfig.mandatoryMfaRoles as readonly string[]).includes(
    String(role)
  );
}
