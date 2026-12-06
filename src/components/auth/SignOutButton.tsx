"use client";

import { LogOut } from "lucide-react";
import { clearSessionActivity } from "@/components/auth/SessionTimeoutGuard";
import { useI18n } from "@/components/i18n/I18nProvider";
import { clearOfflineStorageAndCaches } from "@/lib/offline/cleanup";
import { createClient } from "@/lib/supabase/client";

export function SignOutButton() {
  const { t } = useI18n();
  async function handleSignOut() {
    clearSessionActivity();
    await clearOfflineStorageAndCaches();
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.assign("/login");
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
    >
      <LogOut className="h-4 w-4" />
      {t.nav.logout}
    </button>
  );
}
