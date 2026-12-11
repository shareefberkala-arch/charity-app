"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  Check,
  Clock,
  Copy,
  MessageCircle,
  Phone,
  RefreshCw,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import {
  pollActivationStatusAction,
  submitManualPaymentClaimAction,
} from "@/app/activate/actions";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { OrgLogo } from "@/components/common/OrgLogo";
import { useI18n } from "@/components/i18n/I18nProvider";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { ACTIVATION } from "@/config/activation";
import { getOrganizationName } from "@/config/organization";
import { formatDate, formatDateTime } from "@/lib/i18n";
import { formatInrFromPaise, paiseToRupeesInput } from "@/lib/license/format";
import type { LicensePaymentRecord } from "@/types/database";

interface ActivateViewProps {
  isSuperAdmin: boolean;
  isApprover: boolean;
  amountPaise: number | null;
  todayIso: string;
  minDateIso: string;
  initialClaim: LicensePaymentRecord | null;
}

export function ActivateView({
  isSuperAdmin,
  isApprover,
  amountPaise,
  todayIso,
  minDateIso,
  initialClaim,
}: ActivateViewProps) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const orgName = getOrganizationName(locale);

  const [latestClaim, setLatestClaim] = useState<LicensePaymentRecord | null>(
    initialClaim
  );
  const [qrFailed, setQrFailed] = useState(false);
  const [copiedKey, setCopiedKey] = useState<"upi" | "account" | null>(null);

  const [payerName, setPayerName] = useState("");
  const [amountInr, setAmountInr] = useState(() =>
    paiseToRupeesInput(amountPaise)
  );
  const [paymentDate, setPaymentDate] = useState(todayIso);
  const [utr, setUtr] = useState("");
  const [note, setNote] = useState("");

  const [formError, setFormError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<{
    field?: string;
    message?: string;
  } | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [isPending, startTransition] = useTransition();

  const checkStatus = useCallback(async () => {
    setIsCheckingStatus(true);
    try {
      const res = await pollActivationStatusAction();
      if (res.ok && res.isActive) {
        router.replace("/dashboard");
        router.refresh();
        return;
      }
      if (res.ok && res.claim !== undefined) {
        setLatestClaim(res.claim);
      }
    } finally {
      setIsCheckingStatus(false);
    }
  }, [router]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      void checkStatus();
    }, 20000);
    return () => window.clearInterval(timer);
  }, [checkStatus]);

  async function handleCopy(key: "upi" | "account", value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      // Ignore clipboard failures on locked browser contexts
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFieldError(null);
    setSuccessMessage(null);

    startTransition(async () => {
      const res = await submitManualPaymentClaimAction({
        payerName,
        amountInr,
        paymentDate,
        utr,
        note,
      });

      if (!res.ok) {
        if (res.field && res.error) {
          setFieldError({ field: res.field, message: res.error });
        } else {
          setFormError(res.error || t.app.unexpectedError);
        }
        return;
      }

      if (res.claim) {
        setLatestClaim(res.claim);
      }
      setPayerName("");
      setUtr("");
      setNote("");
      setSuccessMessage(t.activation.claimSubmittedSuccess);
      router.refresh();
    });
  }

  const upiId = ACTIVATION.upi_id?.trim() ?? "";
  const upiQrPath = ACTIVATION.upi_qr_path?.trim() ?? "";
  const bank = ACTIVATION.bank;
  const accountName = bank?.account_name?.trim() ?? "";
  const accountNumber = bank?.account_number?.trim() ?? "";
  const ifsc = bank?.ifsc?.trim() ?? "";
  const bankName = bank?.bank_name?.trim() ?? "";
  const branch = bank?.branch?.trim() ?? "";
  const hasBankDetails = Boolean(
    accountName || accountNumber || ifsc || bankName || branch
  );
  const whatsappDigits = (ACTIVATION.whatsapp_number ?? "").replace(/\D/g, "");
  const supportPhone = ACTIVATION.phone?.trim() ?? "";
  const instructionsText = ACTIVATION.instructions_text?.trim() ?? "";

  const hasAnyPaymentDetails = Boolean(
    upiId ||
      (upiQrPath && !qrFailed) ||
      hasBankDetails ||
      whatsappDigits ||
      supportPhone ||
      instructionsText
  );

  const hasOpenClaim = latestClaim?.status === "submitted";
  const showFeeBanner = amountPaise != null && amountPaise > 0;
  const hasFixedAmount = amountPaise != null && amountPaise > 0;

  return (
    <div className="min-h-screen bg-slate-50 px-3 py-5 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-3xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <OrgLogo sizeClass="h-9 w-9" roundedClass="rounded-xl" />
            <span className="truncate text-base font-bold text-slate-900">
              {orgName}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isApprover && (
              <Link
                href="/license-admin"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
              >
                <BadgeCheck className="h-4 w-4" />
                {t.activation.approverLinkLabel}
              </Link>
            )}
            <LanguageSwitcher variant="compact" />
            <SignOutButton />
          </div>
        </header>

        <section className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  {t.activation.title}
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  {t.activation.subtitle}
                </p>
              </div>
            </div>

            {showFeeBanner && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-right">
                <p className="text-xs font-medium text-emerald-800">
                  {t.activation.amountLabel}
                </p>
                <p className="text-lg font-bold text-emerald-950">
                  {formatInrFromPaise(amountPaise, locale)}
                </p>
              </div>
            )}
          </div>

          {!isSuperAdmin && (
            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              <p className="font-medium text-slate-900">
                {t.activation.pendingContactAdmin}
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>{t.activation.waitingAutoRefreshNote}</span>
                <button
                  type="button"
                  onClick={() => void checkStatus()}
                  disabled={isCheckingStatus}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${isCheckingStatus ? "animate-spin" : ""}`}
                  />
                  {t.activation.checkStatusNowButton}
                </button>
              </div>
            </div>
          )}
        </section>

        {isSuperAdmin && hasAnyPaymentDetails && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-semibold text-slate-900">
              {t.activation.paymentDetailsTitle}
            </h2>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {upiId && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <p className="text-xs font-medium text-slate-500">
                    {t.activation.upiIdLabel}
                  </p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="break-all font-mono text-sm font-semibold text-slate-900">
                      {upiId}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopy("upi", upiId)}
                      className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      {copiedKey === "upi" ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          {t.activation.copiedButton}
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          {t.activation.copyButton}
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {upiQrPath && !qrFailed && (
                <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={upiQrPath}
                    alt={t.activation.upiQrAlt}
                    onError={() => setQrFailed(true)}
                    className="h-40 w-40 rounded-lg bg-white object-contain p-1"
                  />
                </div>
              )}
            </div>

            {hasBankDetails && (
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                  {t.activation.bankDetailsTitle}
                </h3>
                <dl className="mt-2.5 grid gap-2 text-sm sm:grid-cols-2">
                  {accountName && (
                    <div>
                      <dt className="text-xs text-slate-500">
                        {t.activation.accountNameLabel}
                      </dt>
                      <dd className="font-medium text-slate-900">
                        {accountName}
                      </dd>
                    </div>
                  )}
                  {accountNumber && (
                    <div>
                      <dt className="text-xs text-slate-500">
                        {t.activation.accountNumberLabel}
                      </dt>
                      <dd className="mt-0.5 flex items-center gap-2">
                        <span className="font-mono font-semibold text-slate-900">
                          {accountNumber}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopy("account", accountNumber)
                          }
                          className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          {copiedKey === "account" ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-600" />
                              {t.activation.copiedButton}
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              {t.activation.copyButton}
                            </>
                          )}
                        </button>
                      </dd>
                    </div>
                  )}
                  {ifsc && (
                    <div>
                      <dt className="text-xs text-slate-500">
                        {t.activation.ifscLabel}
                      </dt>
                      <dd className="font-mono font-medium text-slate-900">
                        {ifsc}
                      </dd>
                    </div>
                  )}
                  {bankName && (
                    <div>
                      <dt className="text-xs text-slate-500">
                        {t.activation.bankNameLabel}
                      </dt>
                      <dd className="font-medium text-slate-900">{bankName}</dd>
                    </div>
                  )}
                  {branch && (
                    <div>
                      <dt className="text-xs text-slate-500">
                        {t.activation.branchLabel}
                      </dt>
                      <dd className="font-medium text-slate-900">{branch}</dd>
                    </div>
                  )}
                </dl>
              </div>
            )}

            {(whatsappDigits || supportPhone) && (
              <div className="mt-4 flex flex-wrap items-center gap-3">
                {whatsappDigits && (
                  <a
                    href={`https://wa.me/${whatsappDigits}?text=${encodeURIComponent(`${t.activation.whatsappPrefillPrefix} ${orgName}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700"
                  >
                    <MessageCircle className="h-4 w-4" />
                    {t.activation.whatsappButton}
                  </a>
                )}
                {supportPhone && (
                  <a
                    href={`tel:${supportPhone.replace(/[^+\d]/g, "")}`}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Phone className="h-4 w-4" />
                    <span>
                      {t.activation.phoneLabel}: {supportPhone}
                    </span>
                  </a>
                )}
              </div>
            )}

            {instructionsText && (
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-700">
                <p className="text-xs font-semibold text-slate-500">
                  {t.activation.instructionsTitle}
                </p>
                <p className="mt-1 whitespace-pre-line">{instructionsText}</p>
              </div>
            )}
          </section>
        )}

        {isSuperAdmin && latestClaim && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                {t.activation.latestClaimTitle}
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                  latestClaim.status === "submitted"
                    ? "bg-amber-100 text-amber-800"
                    : latestClaim.status === "approved"
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-rose-100 text-rose-800"
                }`}
              >
                {latestClaim.status === "submitted" && (
                  <Clock className="h-3.5 w-3.5" />
                )}
                {latestClaim.status === "rejected" && (
                  <XCircle className="h-3.5 w-3.5" />
                )}
                {latestClaim.status === "approved" && (
                  <Check className="h-3.5 w-3.5" />
                )}
                {t.activation.claimStatuses[latestClaim.status]}
              </span>
            </div>

            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-slate-500">
                  {t.activation.payerNameLabel}
                </dt>
                <dd className="font-medium text-slate-900">
                  {latestClaim.payer_name || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">
                  {t.activation.amountInrLabel}
                </dt>
                <dd className="font-medium text-slate-900">
                  {formatInrFromPaise(latestClaim.amount_paise, locale)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">
                  {t.activation.utrLabel}
                </dt>
                <dd className="font-mono font-medium text-slate-900">
                  {latestClaim.payment_id || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">
                  {t.activation.paymentDateLabel}
                </dt>
                <dd className="font-medium text-slate-900">
                  {formatDate(latestClaim.payment_date, locale)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">
                  {t.licenseAdmin.submittedAtLabel}
                </dt>
                <dd className="font-medium text-slate-900">
                  {formatDateTime(latestClaim.created_at, locale)}
                </dd>
              </div>
              {latestClaim.note && (
                <div>
                  <dt className="text-xs text-slate-500">
                    {t.licenseAdmin.noteLabel}
                  </dt>
                  <dd className="text-slate-800">{latestClaim.note}</dd>
                </div>
              )}
            </dl>

            {latestClaim.status === "rejected" && latestClaim.review_note && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-900">
                <p className="text-xs font-semibold text-rose-700">
                  {t.activation.rejectedNoteLabel}
                </p>
                <p className="mt-1">{latestClaim.review_note}</p>
              </div>
            )}

            {hasOpenClaim && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span>{t.activation.waitingAutoRefreshNote}</span>
                <button
                  type="button"
                  onClick={() => void checkStatus()}
                  disabled={isCheckingStatus}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${isCheckingStatus ? "animate-spin" : ""}`}
                  />
                  {t.activation.checkStatusNowButton}
                </button>
              </div>
            )}
          </section>
        )}

        {isSuperAdmin && !hasOpenClaim && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-semibold text-slate-900">
              {t.activation.claimSectionTitle}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {t.activation.claimSectionSubtitle}
            </p>

            {successMessage && (
              <div
                role="status"
                className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800"
              >
                {successMessage}
              </div>
            )}

            {formError && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="payer-name"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    {t.activation.payerNameLabel} *
                  </label>
                  <input
                    id="payer-name"
                    type="text"
                    required
                    value={payerName}
                    onChange={(e) => setPayerName(e.target.value)}
                    placeholder={t.activation.payerNamePlaceholder}
                    className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                  />
                  {fieldError?.field === "payerName" && (
                    <p className="mt-1 text-xs text-rose-600">
                      {fieldError.message}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="amount-inr"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    {t.activation.amountInrLabel} *
                  </label>
                  <input
                    id="amount-inr"
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    readOnly={hasFixedAmount}
                    value={amountInr}
                    onChange={(e) => setAmountInr(e.target.value)}
                    className={`min-h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 ${
                      hasFixedAmount ? "bg-slate-100" : "bg-white"
                    }`}
                  />
                  {fieldError?.field === "amountInr" && (
                    <p className="mt-1 text-xs text-rose-600">
                      {fieldError.message}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="payment-date"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    {t.activation.paymentDateLabel} *
                  </label>
                  <input
                    id="payment-date"
                    type="date"
                    required
                    min={minDateIso}
                    max={todayIso}
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                  />
                  {fieldError?.field === "paymentDate" && (
                    <p className="mt-1 text-xs text-rose-600">
                      {fieldError.message}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="utr-reference"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    {t.activation.utrLabel} *
                  </label>
                  <input
                    id="utr-reference"
                    type="text"
                    required
                    minLength={8}
                    maxLength={35}
                    value={utr}
                    onChange={(e) => setUtr(e.target.value.toUpperCase())}
                    placeholder={t.activation.utrPlaceholder}
                    className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm uppercase text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    {t.activation.utrHint}
                  </p>
                  {fieldError?.field === "utr" && (
                    <p className="mt-1 text-xs text-rose-600">
                      {fieldError.message}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="claim-note"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  {t.activation.noteLabel}
                </label>
                <textarea
                  id="claim-note"
                  rows={2}
                  maxLength={200}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t.activation.notePlaceholder}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                />
                {fieldError?.field === "note" && (
                  <p className="mt-1 text-xs text-rose-600">
                    {fieldError.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isPending}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isPending
                  ? t.activation.submittingClaim
                  : t.activation.submitClaimButton}
              </button>
            </form>
          </section>
        )}
      </div>
    </div>
  );
}
