import type { UserRole } from "@/types/database";
import type { Translations } from "@/lib/i18n";

export type NavIconName =
  | "dashboard"
  | "districts"
  | "divisions"
  | "aidTypes"
  | "users"
  | "applications"
  | "newApplication"
  | "idCards"
  | "auditLogs";

export interface NavItem {
  href: string;
  label: string;
  icon: NavIconName;
}

export function getNavItemsForRole(
  role: UserRole,
  t: Translations
): NavItem[] {
  switch (role) {
    case "super_admin":
      return [
        { href: "/dashboard", label: t.nav.dashboard, icon: "dashboard" },
        { href: "/districts", label: t.nav.districts, icon: "districts" },
        { href: "/divisions", label: t.nav.divisionsUnits, icon: "divisions" },
        { href: "/aid-types", label: t.nav.aidTypes, icon: "aidTypes" },
        { href: "/users", label: t.nav.users, icon: "users" },
        {
          href: "/applications/new",
          label: t.nav.newApplication,
          icon: "newApplication",
        },
        {
          href: "/applications",
          label: t.nav.applications,
          icon: "applications",
        },
        {
          href: "/id-cards",
          label: t.nav.approvedIdCards,
          icon: "idCards",
        },
        {
          href: "/audit-logs",
          label: t.nav.auditLogs,
          icon: "auditLogs",
        },
      ];
    case "team_leader":
      return [
        { href: "/dashboard", label: t.nav.dashboard, icon: "dashboard" },
        { href: "/users", label: t.nav.myTeam, icon: "users" },
        {
          href: "/applications",
          label: t.nav.applications,
          icon: "applications",
        },
      ];
    case "team_member":
      return [
        { href: "/dashboard", label: t.nav.dashboard, icon: "dashboard" },
        {
          href: "/applications/new",
          label: t.nav.newApplication,
          icon: "newApplication",
        },
        {
          href: "/applications",
          label: t.nav.myApplications,
          icon: "applications",
        },
      ];
  }
}
