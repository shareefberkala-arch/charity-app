"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Shield,
  ShieldOff,
} from "lucide-react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { ORGANIZATION } from "@/config/organization";
import { createClient } from "@/lib/supabase/client";

interface SecurityMfaManagerProps {
  isMandatoryMfa: boolean;
}

export function SecurityMfaManager({
  isMandatoryMfa,
}: SecurityMfaManagerProps) {
  const router = useRouter();
  const { t } = useI18n();
  const [loading, setLoading] = useState(true);
  const [verifiedFactorId, setVerifiedFactorId] = useState<string | null>(null);
  const [enrollFactorId, setEnrollFactorId] = useState<string | null>(null);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadFactors = useCallback(async () => {
    setLoading(true);
    const supabase = createClient();
    const { data, error: listError } = await supabase.auth.mfa.listFactors();
    if (listError) {
      setError(listError.message);
      setLoading(false);
      return;
    }

    const verified = data?.totp?.[0] ?? null;
    setVerifiedFactorId(verified ? verified.id : null);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadFactors();
  }, [loadFactors]);

  async function handleStartEnroll() {
    setError(null);
    setMessage(null);
    setBusy(true);

    try {
      const supabase = createClient();
      const { data: existing } = await supabase.auth.mfa.listFactors();

      // Remove stale unverified TOTP factors before creating a new enrollment.
      const unverified = (existing?.all ?? []).filter(
        (f) => f.factor_type === "totp" && f.status === "unverified"
      );
      for (const factor of unverified) {
        await supabase.auth.mfa.unenroll({ factorId: factor.id });
      }

      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: `${ORGANIZATION.name} Authenticator`,
      });

      if (enrollError || !data) {
        setError(enrollError?.message || t.app.unexpectedError);
        setBusy(false);
        return;
      }

      setEnrollFactorId(data.id);
      setQrCode(data.totp.qr_code);
      setSecret(data.totp.secret);
      setCode("");
    } catch {
      setError(t.app.unexpectedError);
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyEnroll(e: React.FormEvent) {
    e.preventDefault();
    if (!enrollFactorId) return;

    setError(null);
    setBusy(true);

    try {
      const supabase = createClient();
      const { error: verifyError } =
        await supabase.auth.mfa.challengeAndVerify({
          factorId: enrollFactorId,
          code: code.trim(),
        });

      if (verifyError) {
        setError(t.mfa.invalidCode);
        setBusy(false);
        return;
      }

      setEnrollFactorId(null);
      setQrCode(null);
      setSecret(null);
      setCode("");
      setMessage(t.mfa.enrolledSuccess);
      await loadFactors();
      router.refresh();
    } catch {
      setError(t.app.unexpectedError);
    } finally {
      setBusy(false);
    }
  }

  async function handleDisableMfa() {
    if (!verifiedFactorId || isMandatoryMfa) return;

    setError(null);
    setMessage(null);
    setBusy(true);

    try {
      const supabase = createClient();
      const { error: unenrollError } = await supabase.auth.mfa.unenroll({
        factorId: verifiedFactorId,
      });

      if (unenrollError) {
        setError(unenrollError.message);
        setBusy(false);
        return;
      }

      setMessage(t.mfa.removedSuccess);
      await loadFactors();
      router.refresh();
    } catch {
      setError(t.app.unexpectedError);
    } finally {
      setBusy(false);
    }
  }

  async function handleCopySecret() {
    if (!secret) return;
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable; user can select manually.
    }
  }

  const showMandatoryBanner = isMandatoryMfa && !loading && !verifiedFactorId;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {t.mfa.securityTitle}
        </h1>
        <p className="mt-1 text-sm text-slate-600">{t.mfa.securitySubtitle}</p>
      </div>

      {showMandatoryBanner && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="text-sm font-semibold">
              {t.mfa.mandatoryBannerTitle}
            </p>
            <p className="mt-0.5 text-sm text-amber-800">
              {t.mfa.mandatoryBannerBody}
            </p>
          </div>
        </div>
      )}

      {message && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
          <div className="flex items-center gap-2.5 text-sm font-medium">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <span>{message}</span>
          </div>
          <Link
            href="/dashboard"
            className="inline-flex min-h-10 items-center rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700"
          >
            {t.mfa.continueToApp}
          </Link>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        {loading ? (
          <p className="text-sm text-slate-500">{t.app.loading}</p>
        ) : verifiedFactorId ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <Shield className="h-5 w-5" />
              </div>
              <div>
                <p className="text-base font-semibold text-slate-900">
                  {t.mfa.statusEnabled}
                </p>
                {isMandatoryMfa && (
                  <p className="text-xs text-slate-500">
                    {t.mfa.mandatoryAdminNote}
                  </p>
                )}
              </div>
            </div>

            {!isMandatoryMfa && (
              <button
                type="button"
                onClick={handleDisableMfa}
                disabled={busy}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-60"
              >
                <ShieldOff className="h-4 w-4" />
                {busy ? t.mfa.disabling : t.mfa.disableButton}
              </button>
            )}
          </div>
        ) : qrCode ? (
          <div className="space-y-6">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {t.mfa.scanQrTitle}
              </h2>
              <p className="mt-1 text-sm text-slate-600">{t.mfa.scanQrBody}</p>
              <div className="mt-4 flex justify-center rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:justify-start">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrCode}
                  alt="Authenticator QR Code"
                  className="h-48 w-48 rounded-lg bg-white p-2"
                />
              </div>

              {secret && (
                <div className="mt-4">
                  <p className="text-xs font-medium text-slate-600">
                    {t.mfa.manualSecretLabel}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <code className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold tracking-wider text-slate-800">
                      {secret}
                    </code>
                    <button
                      type="button"
                      onClick={handleCopySecret}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          {t.mfa.copiedSecret}
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          {t.mfa.copySecret}
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <form
              onSubmit={handleVerifyEnroll}
              className="space-y-4 border-t border-slate-200 pt-5"
            >
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {t.mfa.enterCodeTitle}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {t.mfa.enterCodeBody}
                </p>
              </div>

              <div className="max-w-xs">
                <label
                  htmlFor="enroll-code"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  {t.mfa.codeLabel}
                </label>
                <input
                  id="enroll-code"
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

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={busy || code.length !== 6}
                  className="min-h-12 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  {busy ? t.mfa.verifying : t.mfa.confirmSetupButton}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQrCode(null);
                    setSecret(null);
                    setEnrollFactorId(null);
                  }}
                  className="min-h-12 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  {t.app.cancel}
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-base font-semibold text-slate-900">
              {t.mfa.statusDisabled}
            </p>
            <button
              type="button"
              onClick={handleStartEnroll}
              disabled={busy}
              className="min-h-12 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {busy ? t.mfa.enrolling : t.mfa.enrollButton}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
