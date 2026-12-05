import { AppShell } from "@/components/layout/AppShell";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { getAuthSession, getCurrentUserProfile } from "@/lib/auth/session";
import { t } from "@/lib/i18n";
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

  const [{ profile, aal }, notificationsResult] = await Promise.all([
    getCurrentUserProfile(),
    supabase
      .from("notifications")
      .select(NOTIFICATION_SELECT)
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(25),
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
    profile.role === "super_admin" && aal.currentLevel !== "aal2";

  const initialNotifications: NotificationItem[] = requiresMfaSetup
    ? []
    : ((notificationsResult.data as NotificationItem[]) ?? []);

  return (
    <AppShell
      profile={profile}
      requiresMfaSetup={requiresMfaSetup}
      initialNotifications={initialNotifications}
    >
      {children}
    </AppShell>
  );
}
