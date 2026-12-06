"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, KeyRound } from "lucide-react";
import { changePasswordAction } from "@/app/(app)/change-password/actions";
import { useI18n } from "@/components/i18n/I18nProvider";

interface ChangePasswordFormProps {
  mustChangePassword: boolean;
  nextHrefAfterChange: string;
}

export function ChangePasswordForm({
  mustChangePassword,
  nextHrefAfterChange,
}: ChangePasswordFormProps) {
  const { t } = useI18n();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 10) {
      setError(t.passwordChange.minLengthError);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t.passwordChange.mismatchError);
      return;
    }

    setSaving(true);
    const result = await changePasswordAction({
      newPassword,
      confirmPassword,
    });
    setSaving(false);

    if (!result.ok) {
      setError(result.error || t.app.unexpectedError);
      return;
    }

    setNewPassword("");
    setConfirmPassword("");
    setSuccess(true);

    if (mustChangePassword) {
      window.location.assign(nextHrefAfterChange);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {t.passwordChange.title}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {t.passwordChange.subtitle}
        </p>
      </div>

      {mustChangePassword && !success && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div className="text-sm">
            <p className="font-semibold">
              {t.passwordChange.forcedBannerTitle}
            </p>
            <p className="mt-0.5 text-amber-800">
              {t.passwordChange.forcedBannerBody}
            </p>
          </div>
        </div>
      )}

      {success && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
          <div className="flex items-center gap-2.5 text-sm font-medium">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <span>{t.passwordChange.successMessage}</span>
          </div>
          <a
            href={nextHrefAfterChange}
            className="inline-flex min-h-10 items-center rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700"
          >
            {t.passwordChange.continueToApp}
          </a>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="max-w-lg space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
      >
        <div>
          <label
            htmlFor="new-password"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            {t.passwordChange.newPasswordLabel}
          </label>
          <input
            id="new-password"
            type="password"
            required
            minLength={10}
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder={t.passwordChange.newPasswordPlaceholder}
            className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>

        <div>
          <label
            htmlFor="confirm-password"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            {t.passwordChange.confirmPasswordLabel}
          </label>
          <input
            id="confirm-password"
            type="password"
            required
            minLength={10}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder={t.passwordChange.confirmPasswordPlaceholder}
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
          disabled={saving}
          className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
        >
          <KeyRound className="h-4 w-4" />
          {saving ? t.passwordChange.submitting : t.passwordChange.submitButton}
        </button>
      </form>
    </div>
  );
}
