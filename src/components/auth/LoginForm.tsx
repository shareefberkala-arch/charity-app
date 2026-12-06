"use client";

import { useState } from "react";
import { markSessionActivity } from "@/components/auth/SessionTimeoutGuard";
import { OrgLogo } from "@/components/common/OrgLogo";
import { useI18n } from "@/components/i18n/I18nProvider";
import { getOrganizationName } from "@/config/organization";
import { isMfaMandatoryForRole } from "@/lib/config/security";
import type { Translations } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/client";

interface LoginFormProps {
  notice?: "disabled" | "timeout" | null;
}

function mapLoginError(
  error: {
    status?: number;
    message?: string;
  } | null,
  t: Translations
): string {
  const msg = String(error?.message ?? "").toLowerCase();
  if (
    error?.status === 429 ||
    msg.includes("rate limit") ||
    msg.includes("too many requests") ||
    msg.includes("over_request_rate_limit")
  ) {
    return t.auth.rateLimited;
  }
  // Never reveal whether an email address exists or is unconfirmed.
  return t.auth.invalidCredentials;
}

export function LoginForm({ notice = null }: LoginFormProps) {
  const { locale, t } = useI18n();
  const orgName = getOrganizationName(locale);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { data, error: signInError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (signInError || !data.user) {
        setError(mapLoginError(signInError, t));
        setLoading(false);
        return;
      }

      const [{ data: profile }, { data: aalData }] = await Promise.all([
        supabase
          .from("profiles")
          .select("role, is_active")
          .eq("id", data.user.id)
          .maybeSingle(),
        supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
      ]);

      if (profile?.is_active === false) {
        await supabase.auth.signOut();
        setError(t.auth.accountDeactivated);
        setLoading(false);
        return;
      }

      markSessionActivity();

      if (aalData?.nextLevel === "aal2" && aalData?.currentLevel !== "aal2") {
        window.location.assign("/mfa/verify");
        return;
      }

      const appMeta = (data.user.app_metadata ?? {}) as Record<
        string,
        unknown
      >;
      if (appMeta.must_change_password === true) {
        window.location.assign("/change-password");
        return;
      }

      if (
        aalData?.currentLevel !== "aal2" &&
        isMfaMandatoryForRole(profile?.role)
      ) {
        window.location.assign("/security");
        return;
      }

      window.location.assign("/dashboard");
    } catch {
      setError(t.app.unexpectedError);
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="mb-6 flex flex-col items-center text-center">
        <div className="mb-3">
          <OrgLogo sizeClass="h-12 w-12" iconClass="h-6 w-6" roundedClass="rounded-xl" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">{orgName}</h1>
        <p className="mt-1 text-sm text-slate-600">{t.auth.loginTitle}</p>
      </div>

      {notice === "disabled" && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {t.auth.accountDeactivated}
        </div>
      )}

      {notice === "timeout" && (
        <div
          role="status"
          className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          {t.auth.sessionTimedOut}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="email"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            {t.auth.emailLabel}
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t.auth.emailPlaceholder}
            className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            {t.auth.passwordLabel}
          </label>
          <input
            id="password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t.auth.passwordPlaceholder}
            className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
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
          disabled={loading}
          className="min-h-12 w-full rounded-xl bg-emerald-600 px-4 text-base font-semibold text-white transition hover:bg-emerald-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? t.auth.signingIn : t.auth.signInButton}
        </button>
      </form>
    </div>
  );
}
