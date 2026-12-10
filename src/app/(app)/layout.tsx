import { Suspense } from "react";
import { Bell } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { AsyncNotificationBell } from "@/components/notifications/AsyncNotificationBell";
import { getCurrentUserProfile } from "@/lib/auth/session";
import { isMfaMandatoryForRole } from "@/lib/config/security";
import { getServerTranslations } from "@/lib/i18n/server";
import { timeAsync } from "@/lib/perf/timing";

function NotificationBellFallback() {
  return (
    <span
      aria-hidden="true"
      className="flex h-9 w-8 items-center justify-center rounded-xl text-slate-300 sm:h-11 sm:w-11"
    >
      <Bell className="h-5 w-5 animate-pulse" />
    </span>
  );
}

export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return timeAsync("layout.total", async () => {
    const [{ profile, aal, mustChangePassword }, { t }] = await Promise.all([
      getCurrentUserProfile(),
      getServerTranslations(),
    ]);

    if (!profile) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <p className="mb-4 text-sm text-slate-700">{t.auth.profileMissing}</p>
            <SignOutButton />
          </div>
        </main>
      );
    }

    const requiresMfaSetup =
      isMfaMandatoryForRole(profile.role) && aal.currentLevel !== "aal2";
    const requiresGate = mustChangePassword || requiresMfaSetup;

    const notificationsSlot = requiresGate ? null : (
      <Suspense fallback={<NotificationBellFallback />}>
        <AsyncNotificationBell userId={String(profile.id)} />
      </Suspense>
    );

    return (
      <AppShell
        profile={profile}
        requiresGate={requiresGate}
        notificationsSlot={notificationsSlot}
      >
        {children}
      </AppShell>
    );
  });
}
