"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  CreditCard,
  FilePlus2,
  FileText,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogOut,
  MapPin,
  ScrollText,
  Shield,
  ShieldCheck,
  Tags,
  Users,
} from "lucide-react";
import {
  clearSessionActivity,
  SessionTimeoutGuard,
} from "@/components/auth/SessionTimeoutGuard";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { useI18n } from "@/components/i18n/I18nProvider";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { getNavItemsForRole, type NavIconName } from "@/lib/navigation";
import { createClient } from "@/lib/supabase/client";
import type { NotificationItem, Profile } from "@/types/database";

interface AppShellProps {
  profile: Profile;
  requiresGate: boolean;
  initialNotifications: NotificationItem[];
  children: React.ReactNode;
}

function NavIcon({
  name,
  className,
}: {
  name: NavIconName;
  className?: string;
}) {
  switch (name) {
    case "dashboard":
      return <LayoutDashboard className={className} />;
    case "districts":
      return <MapPin className={className} />;
    case "divisions":
      return <Layers className={className} />;
    case "aidTypes":
      return <Tags className={className} />;
    case "users":
      return <Users className={className} />;
    case "applications":
      return <FileText className={className} />;
    case "newApplication":
      return <FilePlus2 className={className} />;
    case "idCards":
      return <CreditCard className={className} />;
    case "auditLogs":
      return <ScrollText className={className} />;
  }
}

export function AppShell({
  profile,
  requiresGate,
  initialNotifications,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const { t } = useI18n();
  const [signingOut, setSigningOut] = useState(false);

  const navItems = requiresGate ? [] : getNavItemsForRole(profile.role, t);

  const isRouteActive = (href: string) => {
    if (href === "/applications") {
      return pathname === "/applications";
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  async function handleSignOut() {
    setSigningOut(true);
    clearSessionActivity();
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.assign("/login");
  }

  return (
    <div className="min-h-screen bg-slate-50 md:flex print:block print:bg-white">
      <SessionTimeoutGuard />

      {/* Desktop Sidebar */}
      <aside className="hidden md:sticky md:top-0 md:flex md:h-screen md:w-64 md:shrink-0 md:flex-col md:border-r md:border-slate-200 md:bg-white print:hidden">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900">
              {t.app.name}
            </p>
            <p className="truncate text-xs text-slate-500">
              {t.roles[profile.role]}
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {navItems.map((item) => {
            const active = isRouteActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition ${
                  active
                    ? "bg-emerald-50 text-emerald-700"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                <NavIcon name={item.icon} className="h-5 w-5 shrink-0" />
                <span className="leading-snug">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="space-y-1.5 border-t border-slate-200 p-3">
          <div className="rounded-xl bg-slate-50 px-3.5 py-2.5">
            <p className="truncate text-sm font-semibold text-slate-900">
              {profile.full_name}
            </p>
            {profile.district && (
              <p className="truncate text-xs text-slate-500">
                {profile.district.name} ({profile.district.code})
              </p>
            )}
          </div>

          <Link
            href="/change-password"
            className={`flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition ${
              pathname === "/change-password"
                ? "bg-emerald-50 text-emerald-700"
                : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            <KeyRound className="h-5 w-5 shrink-0" />
            <span>{t.nav.changePassword}</span>
          </Link>

          <Link
            href="/security"
            className={`flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition ${
              pathname === "/security"
                ? "bg-emerald-50 text-emerald-700"
                : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            <Shield className="h-5 w-5 shrink-0" />
            <span>{t.nav.security}</span>
          </Link>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium text-slate-700 transition hover:bg-red-50 hover:text-red-700 disabled:opacity-60"
          >
            <LogOut className="h-5 w-5 shrink-0" />
            <span>{signingOut ? t.nav.signingOut : t.nav.logout}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col print:block">
        {/* Desktop Top Header */}
        <header className="hidden md:sticky md:top-0 md:z-20 md:flex md:h-16 md:items-center md:justify-between md:border-b md:border-slate-200 md:bg-white md:px-6 print:hidden">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">
              {profile.full_name}
            </p>
            <p className="truncate text-xs text-slate-500">
              {t.roles[profile.role]}
              {profile.district
                ? ` · ${profile.district.name} (${profile.district.code})`
                : ""}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <LanguageSwitcher />
            {!requiresGate && (
              <NotificationBell
                userId={String(profile.id)}
                initialNotifications={initialNotifications}
              />
            )}
          </div>
        </header>

        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-slate-200 bg-white px-2.5 sm:px-4 md:hidden print:hidden">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-900">
                {t.app.name}
              </p>
              <p className="truncate text-[11px] text-slate-500">
                {profile.full_name} · {t.roles[profile.role]}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            <LanguageSwitcher variant="compact" className="mr-0.5" />
            {!requiresGate && (
              <NotificationBell
                userId={String(profile.id)}
                initialNotifications={initialNotifications}
              />
            )}
            <Link
              href="/change-password"
              aria-label={t.nav.changePassword}
              className={`flex h-10 w-9 items-center justify-center rounded-xl transition sm:h-11 sm:w-11 ${
                pathname === "/change-password"
                  ? "bg-emerald-50 text-emerald-700"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <KeyRound className="h-5 w-5" />
            </Link>
            <Link
              href="/security"
              aria-label={t.nav.security}
              className={`flex h-10 w-9 items-center justify-center rounded-xl transition sm:h-11 sm:w-11 ${
                pathname === "/security"
                  ? "bg-emerald-50 text-emerald-700"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Shield className="h-5 w-5" />
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              aria-label={t.nav.logout}
              className="flex h-10 w-9 items-center justify-center rounded-xl text-slate-600 transition hover:bg-red-50 hover:text-red-700 disabled:opacity-60 sm:h-11 sm:w-11"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 pb-24 sm:px-6 md:py-8 md:pb-10 print:m-0 print:max-w-none print:p-0">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      {navItems.length > 0 && (
        <nav
          aria-label="Mobile Navigation"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur md:hidden print:hidden"
        >
          <div className="flex overflow-x-auto">
            {navItems.map((item) => {
              const active = isRouteActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex min-h-14 min-w-[76px] flex-1 flex-col items-center justify-center gap-1 px-1.5 py-1.5 text-center text-[11px] font-medium leading-tight transition ${
                    active ? "text-emerald-700" : "text-slate-600"
                  }`}
                >
                  <NavIcon name={item.icon} className="h-5 w-5 shrink-0" />
                  <span className="max-w-full break-words">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
