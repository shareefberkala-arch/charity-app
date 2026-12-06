"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  CreditCard,
  FilePlus2,
  FileText,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogOut,
  MapPin,
  RefreshCw,
  ScrollText,
  Shield,
  Tags,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  clearSessionActivity,
  SessionTimeoutGuard,
} from "@/components/auth/SessionTimeoutGuard";
import { OrgLogo } from "@/components/common/OrgLogo";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { useI18n } from "@/components/i18n/I18nProvider";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { useOfflineSync } from "@/components/pwa/OfflineSyncProvider";
import { getOrganizationName } from "@/config/organization";
import { formatNumber } from "@/lib/i18n";
import { getNavItemsForRole, type NavIconName } from "@/lib/navigation";
import { clearOfflineStorageAndCaches } from "@/lib/offline/cleanup";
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
  const { locale, t } = useI18n();
  const orgName = getOrganizationName(locale);
  const {
    isOnline,
    justCameOnline,
    offlineDrafts,
    isSyncing,
    setActiveUserId,
  } = useOfflineSync();
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    const id = requiresGate ? null : String(profile.id);
    setActiveUserId(id);
    return () => {
      setActiveUserId(null);
    };
  }, [profile.id, requiresGate, setActiveUserId]);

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
    await clearOfflineStorageAndCaches();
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
          <OrgLogo sizeClass="h-9 w-9" iconClass="h-5 w-5" roundedClass="rounded-lg" />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900">
              {orgName}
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
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                isOnline
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-amber-300 bg-amber-50 text-amber-800"
              }`}
            >
              {isOnline ? (
                <Wifi className="h-3.5 w-3.5" />
              ) : (
                <WifiOff className="h-3.5 w-3.5" />
              )}
              {isOnline ? t.offline.statusOnline : t.offline.statusOffline}
            </span>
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
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-1.5 border-b border-slate-200 bg-white px-2 sm:gap-2 sm:px-4 md:hidden print:hidden">
          <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
            <OrgLogo sizeClass="h-8 w-8" iconClass="h-4 w-4" roundedClass="rounded-lg" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-900">
                {orgName}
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
              className={`flex h-9 w-8 items-center justify-center rounded-xl transition sm:h-11 sm:w-11 ${
                pathname === "/change-password"
                  ? "bg-emerald-50 text-emerald-700"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <KeyRound className="h-4 w-4 sm:h-5 sm:w-5" />
            </Link>
            <Link
              href="/security"
              aria-label={t.nav.security}
              className={`flex h-9 w-8 items-center justify-center rounded-xl transition sm:h-11 sm:w-11 ${
                pathname === "/security"
                  ? "bg-emerald-50 text-emerald-700"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Shield className="h-4 w-4 sm:h-5 sm:w-5" />
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              aria-label={t.nav.logout}
              className="flex h-9 w-8 items-center justify-center rounded-xl text-slate-600 transition hover:bg-red-50 hover:text-red-700 disabled:opacity-60 sm:h-11 sm:w-11"
            >
              <LogOut className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 pb-24 sm:px-6 md:py-8 md:pb-10 print:m-0 print:max-w-none print:p-0">
          {!isOnline ? (
            <div
              role="status"
              className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-950 print:hidden"
            >
              <div className="flex items-center gap-2">
                <WifiOff className="h-4 w-4 shrink-0 text-amber-700" />
                <span>{t.offline.offlineBanner}</span>
              </div>
              {offlineDrafts.length > 0 && (
                <span className="rounded-full bg-amber-200/80 px-2.5 py-0.5 font-semibold text-amber-950">
                  {formatNumber(offlineDrafts.length, locale)}{" "}
                  {t.offline.pendingCountLabel}
                </span>
              )}
            </div>
          ) : isSyncing ? (
            <div
              role="status"
              className="mb-4 flex items-center gap-2 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-medium text-blue-900 print:hidden"
            >
              <RefreshCw className="h-4 w-4 shrink-0 animate-spin text-blue-700" />
              <span>{t.offline.syncingBanner}</span>
            </div>
          ) : justCameOnline ? (
            <div
              role="status"
              className="mb-4 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900 print:hidden"
            >
              <Wifi className="h-4 w-4 shrink-0 text-emerald-700" />
              <span>{t.offline.backOnlineBanner}</span>
            </div>
          ) : null}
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
