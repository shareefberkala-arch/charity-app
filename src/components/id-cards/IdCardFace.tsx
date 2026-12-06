"use client";

import { useState, type ReactNode } from "react";
import { User } from "lucide-react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { ORGANIZATION, getOrganizationName } from "@/config/organization";

export interface CardRenderData {
  id: string;
  idNumber: string;
  fullName: string;
  districtLabel: string;
  divisionLabel?: string | null;
  unitLabel?: string | null;
  teamCode: string | null;
  issueDate: string;
  signedPhotoUrl: string | null;
  qrSvg: string;
}

export async function waitForImagesAndFonts(container: HTMLElement | null) {
  if (!container) return;

  const imgs = Array.from(container.querySelectorAll("img"));
  await Promise.all(
    imgs.map((img) => {
      if (img.complete) return Promise.resolve();
      return new Promise<void>((resolve) => {
        img.addEventListener("load", () => resolve(), { once: true });
        img.addEventListener("error", () => resolve(), { once: true });
      });
    })
  );

  if (typeof document !== "undefined" && "fonts" in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font readiness errors.
    }
  }
}

export function CardCutGuide({ children }: { children: ReactNode }) {
  return (
    <div className="relative inline-block p-[1.5mm]">
      <span className="pointer-events-none absolute left-0 top-0 h-[2.5mm] w-[2.5mm] border-l border-t border-slate-500" />
      <span className="pointer-events-none absolute right-0 top-0 h-[2.5mm] w-[2.5mm] border-r border-t border-slate-500" />
      <span className="pointer-events-none absolute bottom-0 left-0 h-[2.5mm] w-[2.5mm] border-b border-l border-slate-500" />
      <span className="pointer-events-none absolute bottom-0 right-0 h-[2.5mm] w-[2.5mm] border-b border-r border-slate-500" />
      {children}
    </div>
  );
}

function SafeCardImage({
  src,
  alt,
  className,
}: {
  src?: string;
  alt: string;
  className: string;
}) {
  const [failed, setFailed] = useState(false);
  const cleanSrc = src?.trim();
  if (!cleanSrc || failed) return null;

  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={cleanSrc}
      alt={alt}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

function AdaptiveLabelRow({
  label,
  value,
}: {
  label: string;
  value?: string | null;
}) {
  const clean = value?.trim();
  if (!clean) return null;
  const isLong = clean.length > 22;

  return (
    <p
      className={`line-clamp-2 break-words leading-tight ${
        isLong ? "text-[5.5pt]" : "text-[6.1pt]"
      }`}
    >
      <span className="font-semibold text-slate-500">{label}: </span>
      <span className="font-medium text-slate-900">{clean}</span>
    </p>
  );
}

export function IdCardFront({
  card,
  forSheet = false,
}: {
  card: CardRenderData;
  forSheet?: boolean;
}) {
  const { locale, t } = useI18n();
  const orgName = getOrganizationName(locale);
  const tagline = ORGANIZATION.tagline?.trim();
  const logoPath = ORGANIZATION.logo_path?.trim();
  const isLongName = card.fullName.trim().length > 22;

  return (
    <div
      className={`box-border flex h-[54mm] w-[85.6mm] flex-col overflow-hidden bg-white text-slate-900 ${
        forSheet
          ? "border border-dashed border-slate-400"
          : "rounded-[2.5mm] border border-slate-300 shadow-sm print:rounded-none print:border-dashed print:border-slate-400 print:shadow-none"
      }`}
    >
      {/* Header Band */}
      <div className="flex shrink-0 items-center gap-[2mm] bg-emerald-700 px-[3mm] py-[1.4mm] text-white">
        {logoPath && (
          <SafeCardImage
            src={logoPath}
            alt={orgName}
            className="h-[6mm] w-[6mm] shrink-0 rounded-[0.8mm] bg-white p-[0.3mm] object-contain"
          />
        )}
        <div className="min-w-0 leading-tight">
          <p className="truncate text-[9.5pt] font-bold tracking-tight">
            {orgName}
          </p>
          {tagline && (
            <p className="truncate text-[6pt] leading-tight text-emerald-100">
              {tagline}
            </p>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex min-h-0 flex-1 items-center gap-[2.8mm] px-[3mm] py-[1.8mm]">
        <div className="flex h-[26mm] w-[20.5mm] shrink-0 items-center justify-center overflow-hidden rounded-[1.5mm] border border-slate-200 bg-slate-50">
          {card.signedPhotoUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={card.signedPhotoUrl}
              alt={card.fullName}
              className="h-full w-full object-cover"
            />
          ) : (
            <User className="h-7 w-7 text-slate-300" />
          )}
        </div>

        <div className="flex h-full min-w-0 flex-1 flex-col justify-between overflow-hidden py-[0.2mm]">
          <div className="min-w-0">
            <p
              className={`line-clamp-2 break-words font-bold leading-tight text-slate-900 ${
                isLongName ? "text-[7.5pt]" : "text-[8.8pt]"
              }`}
            >
              {card.fullName}
            </p>
            <p className="mt-[0.8mm] inline-block rounded-[1mm] border border-emerald-200 bg-emerald-50 px-[1.4mm] py-[0.2mm] font-mono text-[7.4pt] font-bold leading-tight text-emerald-900">
              {card.idNumber}
            </p>
          </div>

          <div className="min-w-0 space-y-[0.35mm] text-slate-700">
            <AdaptiveLabelRow
              label={t.idCards.districtLabel}
              value={card.districtLabel}
            />
            <AdaptiveLabelRow
              label={t.idCards.divisionLabel}
              value={card.divisionLabel}
            />
            <AdaptiveLabelRow
              label={t.idCards.unitLabel}
              value={card.unitLabel}
            />
            <AdaptiveLabelRow
              label={t.idCards.teamCodeLabel}
              value={card.teamCode}
            />
            <AdaptiveLabelRow
              label={t.idCards.issuedLabel}
              value={card.issueDate !== "—" ? card.issueDate : null}
            />
          </div>
        </div>
      </div>

      {/* Bottom Accent */}
      <div className="h-[1.2mm] w-full shrink-0 bg-emerald-700" />
    </div>
  );
}

export function IdCardBack({
  card,
  forSheet = false,
}: {
  card: CardRenderData;
  forSheet?: boolean;
}) {
  const { locale, t } = useI18n();
  const orgName = getOrganizationName(locale);

  const address = ORGANIZATION.address?.trim();
  const phones = (ORGANIZATION.phones ?? [])
    .map((p) => p.trim())
    .filter(Boolean);
  const email = ORGANIZATION.email?.trim();
  const website = ORGANIZATION.website?.trim();
  const registrationNumber = ORGANIZATION.registration_number?.trim();
  const cardReturnNote = ORGANIZATION.card_return_note?.trim();
  const signatoryName = ORGANIZATION.signatory_name?.trim();
  const signatoryTitle = ORGANIZATION.signatory_title?.trim();
  const signatureImagePath = ORGANIZATION.signature_image_path?.trim();

  const [signatureImgFailed, setSignatureImgFailed] = useState(false);

  const hasContactDetails = Boolean(
    address || phones.length > 0 || email || website || registrationNumber
  );
  const hasSignatory = Boolean(
    signatoryName ||
      signatoryTitle ||
      (signatureImagePath && !signatureImgFailed)
  );
  const hasRightColumn = Boolean(
    hasContactDetails || cardReturnNote || hasSignatory
  );

  return (
    <div
      className={`box-border flex h-[54mm] w-[85.6mm] flex-col justify-between overflow-hidden bg-white p-[2.8mm] text-slate-900 ${
        forSheet
          ? "border border-dashed border-slate-400"
          : "rounded-[2.5mm] border border-slate-300 shadow-sm print:rounded-none print:border-dashed print:border-slate-400 print:shadow-none"
      }`}
    >
      {/* Top header */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-emerald-200 pb-[1mm]">
        <span className="truncate text-[8pt] font-bold text-emerald-800">
          {orgName}
        </span>
        <span className="shrink-0 font-mono text-[6.8pt] font-semibold text-slate-600">
          {card.idNumber}
        </span>
      </div>

      {/* Middle: QR Left + Optional Org Contact / Return Note / Signatory Right */}
      <div
        className={`flex min-h-0 flex-1 items-center gap-[2.8mm] py-[1.2mm] ${
          hasRightColumn ? "justify-between" : "justify-center"
        }`}
      >
        <div className="flex shrink-0 flex-col items-center justify-center">
          <div
            className="h-[22.5mm] w-[22.5mm] rounded-[1.2mm] border border-slate-200 bg-white p-[0.6mm] [&>svg]:h-full [&>svg]:w-full"
            dangerouslySetInnerHTML={{ __html: card.qrSvg }}
          />
          <p className="mt-[0.7mm] max-w-[24mm] break-words text-center text-[5.8pt] font-semibold leading-tight text-slate-700">
            {t.idCards.scanToVerify}
          </p>
        </div>

        {hasRightColumn && (
          <div className="flex h-full min-w-0 flex-1 flex-col justify-between overflow-hidden py-[0.2mm]">
            <div className="space-y-[0.4mm] text-[5.7pt] leading-tight text-slate-600">
              {address && (
                <p className="line-clamp-2 break-words text-slate-700">
                  {address}
                </p>
              )}
              {phones.length > 0 && (
                <p className="line-clamp-1 break-words">
                  <span className="font-semibold text-slate-500">
                    {t.idCards.phoneLabel}:{" "}
                  </span>
                  {phones.join(", ")}
                </p>
              )}
              {email && (
                <p className="truncate">
                  <span className="font-semibold text-slate-500">
                    {t.idCards.emailLabel}:{" "}
                  </span>
                  {email}
                </p>
              )}
              {website && (
                <p className="truncate">
                  <span className="font-semibold text-slate-500">
                    {t.idCards.websiteLabel}:{" "}
                  </span>
                  {website}
                </p>
              )}
              {registrationNumber && (
                <p className="truncate">
                  <span className="font-semibold text-slate-500">
                    {t.idCards.regNoLabel}:{" "}
                  </span>
                  {registrationNumber}
                </p>
              )}
              {cardReturnNote && (
                <p className="line-clamp-2 break-words pt-[0.4mm] italic text-slate-500">
                  {cardReturnNote}
                </p>
              )}
            </div>

            {hasSignatory && (
              <div className="pt-[1mm]">
                {signatureImagePath && !signatureImgFailed && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={signatureImagePath}
                    alt={signatoryName || signatoryTitle || orgName}
                    onError={() => setSignatureImgFailed(true)}
                    className="mb-[0.4mm] h-[5mm] max-w-[30mm] object-contain object-left"
                  />
                )}
                <div className="w-[34mm] border-t border-slate-400 pt-[0.5mm]">
                  {signatoryName && (
                    <p className="truncate text-[6pt] font-semibold leading-tight text-slate-800">
                      {signatoryName}
                    </p>
                  )}
                  {signatoryTitle && (
                    <p className="truncate text-[5.5pt] leading-tight text-slate-600">
                      {signatoryTitle}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Accent */}
      <div className="-mx-[2.8mm] -mb-[2.8mm] h-[1.2mm] shrink-0 bg-emerald-700" />
    </div>
  );
}
