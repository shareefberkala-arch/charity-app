import { AppShell } from "@/components/layout/AppShell";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { getAuthSession, getCurrentUserProfile } from "@/lib/auth/session";
import { isMfaMandatoryForRole } from "@/lib/config/security";
import { getServerTranslations } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import type { NotificationItem } from "@/types/database";

const NOTIFICATION_SELECT =
  "id, user_id, beneficiary_id, title, message, is_read, created_at";

export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { userId } = await getAuthSession();
  const supabase = await createClient();

  const [{ profile, aal, mustChangePassword }, notificationsResult, { t }] =
    await Promise.all([
      getCurrentUserProfile(),
      supabase
        .from("notifications")
        .select(NOTIFICATION_SELECT)
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(25),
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

  const initialNotifications: NotificationItem[] = requiresGate
    ? []
    : ((notificationsResult.data as NotificationItem[]) ?? []);

  return (
    <AppShell
      profile={profile}
      requiresGate={requiresGate}
      initialNotifications={initialNotifications}
    >
      {children}
    </AppShell>
  );
}
