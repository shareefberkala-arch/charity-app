"use client";

import { useEffect, useState } from "react";
import { KeyRound, LogOut } from "lucide-react";
import {
  clearSessionActivity,
  markSessionActivity,
} from "@/components/auth/SessionTimeoutGuard";
import { useI18n } from "@/components/i18n/I18nProvider";
import { clearOfflineStorageAndCaches } from "@/lib/offline/cleanup";
import { createClient } from "@/lib/supabase/client";

export function MfaVerifyForm() {
  const { t } = useI18n();
  const [factorId, setFactorId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    async function loadFactor() {
      const supabase = createClient();
      const { data, error: listError } = await supabase.auth.mfa.listFactors();

      if (listError || !data?.totp?.length) {
        setError(t.mfa.noFactorError);
      } else {
        setFactorId(data.totp[0].id);
      }
      setInitializing(false);
    }

    loadFactor();
  }, [t.mfa.noFactorError]);

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    if (!factorId) return;

    setError(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { error: verifyError } =
        await supabase.auth.mfa.challengeAndVerify({
          factorId,
          code: code.trim(),
        });

      if (verifyError) {
        const msg = String(verifyError.message ?? "").toLowerCase();
        if (
          verifyError.status === 429 ||
          msg.includes("rate limit") ||
          msg.includes("too many")
        ) {
          setError(t.mfa.rateLimited);
        } else {
          setError(t.mfa.invalidCode);
        }
        setLoading(false);
        return;
      }

      markSessionActivity();

      const {
        data: { user },
      } = await supabase.auth.getUser();
      const appMeta = (user?.app_metadata ?? {}) as Record<string, unknown>;
      if (appMeta.must_change_password === true) {
        window.location.assign("/change-password");
        return;
      }

      window.location.assign("/dashboard");
    } catch {
      setError(t.app.unexpectedError);
      setLoading(false);
    }
  }

  async function handleSignOut() {
    clearSessionActivity();
    await clearOfflineStorageAndCaches();
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.assign("/login");
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="mb-6 flex flex-col items-center text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-600 text-white">
          <KeyRound className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">{t.mfa.verifyTitle}</h1>
        <p className="mt-1 text-sm text-slate-600">{t.mfa.verifySubtitle}</p>
      </div>

      {initializing ? (
        <p className="py-6 text-center text-sm text-slate-500">
          {t.app.loading}
        </p>
      ) : (
        <form onSubmit={handleVerify} className="space-y-4">
          <div>
            <label
              htmlFor="totp-code"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              {t.mfa.codeLabel}
            </label>
            <input
              id="totp-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              placeholder={t.mfa.codePlaceholder}
              className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-center text-xl font-semibold tracking-[0.35em] text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !factorId || code.length !== 6}
            className="min-h-12 w-full rounded-xl bg-emerald-600 px-4 text-base font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? t.mfa.verifying : t.mfa.verifyButton}
          </button>
        </form>
      )}

      <button
        type="button"
        onClick={handleSignOut}
        className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
      >
        <LogOut className="h-4 w-4" />
        {t.nav.logout}
      </button>
    </div>
  );
}
