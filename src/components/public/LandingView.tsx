"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Globe,
  Hash,
  LogIn,
  Mail,
  MapPin,
  Phone,
  QrCode,
} from "lucide-react";
import { OrgBannerBand } from "@/components/common/OrgBanner";
import { OrgLogo } from "@/components/common/OrgLogo";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { useI18n } from "@/components/i18n/I18nProvider";
import {
  ORGANIZATION,
  getOrganizationName,
  normalizeWebsiteUrl,
} from "@/config/organization";

export function LandingView() {
  const { locale, t } = useI18n();
  const [showVerifyHelp, setShowVerifyHelp] = useState(false);

  const orgName = getOrganizationName(locale);
  const fullName = ORGANIZATION.full_name?.trim();
  const address = ORGANIZATION.address?.trim();
  const phones = (ORGANIZATION.phones ?? [])
    .map((p) => p.trim())
    .filter(Boolean);
  const email = ORGANIZATION.email?.trim();
  const website = ORGANIZATION.website?.trim();
  const websiteHref = normalizeWebsiteUrl(website);
  const registrationNumber = ORGANIZATION.registration_number?.trim();

  const hasContactDetails = Boolean(
    address || phones.length > 0 || email || websiteHref || registrationNumber
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-3 py-3 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <OrgLogo
              sizeClass="h-10 w-10 sm:h-11 sm:w-11"
              roundedClass="rounded-xl"
            />
            <div className="min-w-0">
              <p className="truncate text-base font-bold text-slate-900 sm:text-lg">
                {orgName}
              </p>
              {fullName && fullName !== orgName && (
                <p className="truncate text-xs text-slate-500">{fullName}</p>
              )}
            </div>
          </div>

          <div className="shrink-0">
            <div className="sm:hidden">
              <LanguageSwitcher variant="compact" />
            </div>
            <div className="hidden sm:block">
              <LanguageSwitcher />
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-5 px-3 py-5 sm:px-6 sm:py-8">
        {/* Dark Band with Banner */}
        <OrgBannerBand
          className="overflow-hidden rounded-2xl bg-[#072f21] px-4 py-4 shadow-sm sm:px-6 sm:py-5"
          imgClassName="mx-auto max-h-24 w-full object-contain sm:max-h-28"
        />

        {/* Primary Actions Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start gap-3">
            <OrgLogo
              sizeClass="h-11 w-11"
              roundedClass="rounded-xl"
            />
            <div className="min-w-0">
              <h1 className="text-lg font-bold text-slate-900 sm:text-xl">
                {fullName || orgName}
              </h1>
              {fullName && fullName !== orgName && (
                <p className="text-sm font-medium text-emerald-700">
                  {orgName}
                </p>
              )}
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <Link
              href="/login"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 text-base font-semibold text-white transition hover:bg-emerald-800"
            >
              <LogIn className="h-5 w-5 shrink-0" />
              <span>{t.landing.signInButton}</span>
            </Link>

            <button
              type="button"
              aria-expanded={showVerifyHelp}
              onClick={() => setShowVerifyHelp((prev) => !prev)}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-5 text-base font-semibold text-emerald-900 transition hover:bg-emerald-100"
            >
              <QrCode className="h-5 w-5 shrink-0" />
              <span>{t.landing.verifyIdCardButton}</span>
            </button>
          </div>

          {showVerifyHelp && (
            <div
              role="region"
              aria-label={t.landing.verifyHelpTitle}
              className="mt-4 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-950"
            >
              <QrCode className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
              <div>
                <p className="font-semibold text-emerald-900">
                  {t.landing.verifyHelpTitle}
                </p>
                <p className="mt-1 leading-relaxed text-emerald-800">
                  {t.landing.verifyHelpBody}
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Contact Card */}
        {hasContactDetails && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-bold text-slate-900">
              {t.landing.contactTitle}
            </h2>

            <dl className="mt-4 space-y-3.5 text-sm">
              {address && (
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-slate-500">
                      {t.landing.addressLabel}
                    </dt>
                    <dd className="mt-0.5 break-words text-slate-800">
                      {address}
                    </dd>
                  </div>
                </div>
              )}

              {phones.length > 0 && (
                <div className="flex items-start gap-3">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-slate-500">
                      {t.landing.phoneLabel}
                    </dt>
                    <dd className="mt-0.5 flex flex-wrap gap-x-4 gap-y-1">
                      {phones.map((num) => (
                        <a
                          key={num}
                          href={`tel:${num.replace(/\s+/g, "")}`}
                          className="font-medium text-emerald-700 underline-offset-2 hover:underline"
                        >
                          {num}
                        </a>
                      ))}
                    </dd>
                  </div>
                </div>
              )}

              {website && websiteHref && (
                <div className="flex items-start gap-3">
                  <Globe className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-slate-500">
                      {t.landing.websiteLabel}
                    </dt>
                    <dd className="mt-0.5 break-all">
                      <a
                        href={websiteHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-emerald-700 underline-offset-2 hover:underline"
                      >
                        {website}
                      </a>
                    </dd>
                  </div>
                </div>
              )}

              {email && (
                <div className="flex items-start gap-3">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-slate-500">
                      {t.landing.emailLabel}
                    </dt>
                    <dd className="mt-0.5 break-all">
                      <a
                        href={`mailto:${email}`}
                        className="font-medium text-emerald-700 underline-offset-2 hover:underline"
                      >
                        {email}
                      </a>
                    </dd>
                  </div>
                </div>
              )}

              {registrationNumber && (
                <div className="flex items-start gap-3">
                  <Hash className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-slate-500">
                      {t.landing.regNoLabel}
                    </dt>
                    <dd className="mt-0.5 text-slate-800">
                      {registrationNumber}
                    </dd>
                  </div>
                </div>
              )}
            </dl>
          </section>
        )}
      </main>
    </div>
  );
}
