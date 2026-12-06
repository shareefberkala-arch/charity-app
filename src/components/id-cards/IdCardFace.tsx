"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { User } from "lucide-react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { ORGANIZATION, getOrganizationName } from "@/config/organization";
import type { CardStatus } from "@/types/database";

export interface CardRenderData {
  id: string;
  idNumber: string;
  fullName: string;
  districtLabel: string;
  divisionLabel?: string | null;
  unitLabel?: string | null;
  teamCode: string | null;
  issueDate: string;
  validUntilLabel?: string | null;
  cardStatus?: CardStatus;
  signedPhotoUrl: string | null;
  qrSvg: string;
}

const PRINT_EXACT_STYLE: CSSProperties = {
  WebkitPrintColorAdjust: "exact",
  printColorAdjust: "exact",
};

export async function waitForImagesAndFonts(container: HTMLElement | null) {
  if (!container) return;

  const imgs = Array.from(container.querySelectorAll("img"));
  await Promise.all(
    imgs.map(async (img) => {
      if (!img.complete) {
        await new Promise<void>((resolve) => {
          img.addEventListener("load", () => resolve(), { once: true });
          img.addEventListener("error", () => resolve(), { once: true });
        });
      }
      if (typeof img.decode === "function") {
        try {
          await img.decode();
        } catch {
          // Ignore decode failures for broken or fallback images.
        }
      }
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
    <div className="relative inline-block p-[1.5mm] print:break-inside-avoid">
      <span className="pointer-events-none absolute left-0 top-0 h-[2.5mm] w-[2.5mm] border-l-[0.25mm] border-t-[0.25mm] border-dashed border-slate-500" />
      <span className="pointer-events-none absolute right-0 top-0 h-[2.5mm] w-[2.5mm] border-r-[0.25mm] border-t-[0.25mm] border-dashed border-slate-500" />
      <span className="pointer-events-none absolute bottom-0 left-0 h-[2.5mm] w-[2.5mm] border-b-[0.25mm] border-l-[0.25mm] border-dashed border-slate-500" />
      <span className="pointer-events-none absolute bottom-0 right-0 h-[2.5mm] w-[2.5mm] border-b-[0.25mm] border-r-[0.25mm] border-dashed border-slate-500" />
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

function getFullNameStyleClass(name: string): string {
  const clean = name.trim();
  const hasIndic = /[\u0C80-\u0D7F]/.test(clean);
  const len = clean.length;

  if (hasIndic) {
    if (len > 30) return "text-[6pt] leading-[1.22]";
    if (len > 20) return "text-[6.8pt] leading-[1.22]";
    return "text-[7.8pt] leading-[1.24]";
  }

  if (len > 32) return "text-[6.6pt] leading-[1.16]";
  if (len > 22) return "text-[7.5pt] leading-[1.16]";
  return "text-[8.6pt] leading-[1.18]";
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
  const isLong = clean.length > 20 || /[\u0C80-\u0D7F]/.test(clean);

  return (
    <p
      className={`overflow-hidden break-words leading-[1.18] [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2] ${
        isLong ? "text-[5.2pt]" : "text-[5.8pt]"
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
  const nameClass = getFullNameStyleClass(card.fullName);

  return (
    <div
      style={PRINT_EXACT_STYLE}
      className={`box-border flex h-[54mm] w-[85.6mm] flex-col overflow-hidden bg-white text-slate-900 ${
        forSheet
          ? "border-[0.25mm] border-dashed border-slate-500"
          : "rounded-[2.5mm] border border-slate-300 shadow-sm print:rounded-none print:border-[0.25mm] print:border-dashed print:border-slate-500 print:shadow-none"
      }`}
    >
      {/* Header Band */}
      <div
        style={PRINT_EXACT_STYLE}
        className="flex shrink-0 items-center gap-[2mm] bg-[#072f21] px-[3mm] py-[1.4mm] text-white"
      >
        {logoPath && (
          <SafeCardImage
            src={logoPath}
            alt={orgName}
            className="h-[6mm] w-[6mm] shrink-0 rounded-[0.8mm] bg-white p-[0.35mm] object-contain"
          />
        )}
        <div className="min-w-0 leading-tight">
          <p className="truncate text-[9.2pt] font-bold tracking-tight text-white">
            {orgName}
          </p>
          {tagline && (
            <p className="truncate text-[5.8pt] leading-tight text-emerald-100">
              {tagline}
            </p>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex min-h-0 flex-1 items-center gap-[2.6mm] overflow-hidden px-[3mm] py-[1.6mm]">
        <div className="flex h-[25mm] w-[19.5mm] shrink-0 items-center justify-center overflow-hidden rounded-[1.5mm] border border-slate-200 bg-slate-50">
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

        <div className="flex h-full min-w-0 flex-1 flex-col justify-between overflow-hidden py-[0.1mm]">
          <div className="min-w-0">
            <p
              className={`overflow-hidden break-words font-bold text-slate-900 [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2] ${nameClass}`}
            >
              {card.fullName}
            </p>
            <p
              style={PRINT_EXACT_STYLE}
              className="mt-[0.7mm] inline-block rounded-[1mm] border border-emerald-200 bg-emerald-50 px-[1.3mm] py-[0.2mm] font-mono text-[6.9pt] font-bold leading-tight text-emerald-900"
            >
              {card.idNumber}
            </p>
          </div>

          <div className="min-w-0 space-y-[0.3mm] text-slate-700">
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
            <AdaptiveLabelRow
              label={t.idCards.validUntilLabel}
              value={card.validUntilLabel}
            />
          </div>
        </div>
      </div>

      {/* Bottom Accent */}
      <div
        style={PRINT_EXACT_STYLE}
        className="h-[1.2mm] w-full shrink-0 bg-[#072f21]"
      />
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
  const fullName = ORGANIZATION.full_name?.trim();
  const address = ORGANIZATION.address?.trim();
  const phones = (ORGANIZATION.phones ?? [])
    .map((p) => p.trim())
    .filter(Boolean);
  const email = ORGANIZATION.email?.trim();
  const website = ORGANIZATION.website?.trim();
  const registrationNumber = ORGANIZATION.registration_number?.trim();
  const bannerPath = ORGANIZATION.banner_path?.trim();
  const cardReturnNote = ORGANIZATION.card_return_note?.trim();
  const signatoryName = ORGANIZATION.signatory_name?.trim();
  const signatoryTitle = ORGANIZATION.signatory_title?.trim();
  const signatureImagePath = ORGANIZATION.signature_image_path?.trim();

  const [bannerImgFailed, setBannerImgFailed] = useState(false);
  const [signatureImgFailed, setSignatureImgFailed] = useState(false);

  const showBannerImage = Boolean(bannerPath) && !bannerImgFailed;
  const hasSignatory = Boolean(
    signatoryName ||
      signatoryTitle ||
      (signatureImagePath && !signatureImgFailed)
  );
  const hasSideDetails = Boolean(cardReturnNote || hasSignatory);

  const fallbackMetaParts = [
    phones.length > 0 ? phones.join(" | ") : "",
    website || "",
    email || "",
    registrationNumber ? `${t.idCards.regNoLabel}: ${registrationNumber}` : "",
  ].filter(Boolean);

  return (
    <div
      style={PRINT_EXACT_STYLE}
      className={`box-border flex h-[54mm] w-[85.6mm] flex-col justify-between overflow-hidden bg-white text-slate-900 ${
        forSheet
          ? "border-[0.25mm] border-dashed border-slate-500"
          : "rounded-[2.5mm] border border-slate-300 shadow-sm print:rounded-none print:border-[0.25mm] print:border-dashed print:border-slate-500 print:shadow-none"
      }`}
    >
      {/* Top Bar */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-emerald-200 px-[3mm] py-[1.2mm]">
        <span className="truncate text-[7.5pt] font-bold text-emerald-900">
          {orgName}
        </span>
        <span className="shrink-0 font-mono text-[6.6pt] font-semibold text-slate-600">
          {card.idNumber}
        </span>
      </div>

      {/* Middle: QR + "Scan to verify", plus optional return note / signatory when set */}
      <div
        className={`flex min-h-0 flex-1 items-center px-[3mm] py-[1.2mm] ${
          hasSideDetails ? "justify-between gap-[3mm]" : "justify-center"
        }`}
      >
        <div className="flex shrink-0 flex-col items-center justify-center">
          <div
            className={`rounded-[1.2mm] border border-slate-200 bg-white p-[0.6mm] [&>svg]:h-full [&>svg]:w-full ${
              hasSideDetails ? "h-[21mm] w-[21mm]" : "h-[23mm] w-[23mm]"
            }`}
            dangerouslySetInnerHTML={{ __html: card.qrSvg }}
          />
          <p className="mt-[0.8mm] max-w-[26mm] break-words text-center text-[5.9pt] font-semibold leading-tight text-slate-700">
            {t.idCards.scanToVerify}
          </p>
        </div>

        {hasSideDetails && (
          <div className="flex h-full min-w-0 flex-1 flex-col justify-between overflow-hidden py-[0.5mm]">
            {cardReturnNote && (
              <p className="line-clamp-3 break-words text-[5.5pt] italic leading-tight text-slate-600">
                {cardReturnNote}
              </p>
            )}

            {hasSignatory && (
              <div className="mt-auto pt-[1mm]">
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
                    <p className="truncate text-[5.4pt] leading-tight text-slate-600">
                      {signatoryTitle}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Dark Bottom Band: Banner image or fallback text from ORGANIZATION */}
      <div
        style={PRINT_EXACT_STYLE}
        className="flex shrink-0 flex-col items-center justify-center bg-[#072f21] px-[2.4mm] py-[1.4mm] text-white"
      >
        {showBannerImage ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={bannerPath}
            alt={fullName || orgName}
            onError={() => setBannerImgFailed(true)}
            className="mx-auto max-h-[11.5mm] w-full object-contain"
          />
        ) : (
          <div className="w-full space-y-[0.2mm] text-center leading-tight">
            <p className="truncate text-[6pt] font-bold text-white">
              {fullName || orgName}
            </p>
            {address && (
              <p className="line-clamp-1 break-words text-[5pt] text-emerald-100">
                {address}
              </p>
            )}
            {fallbackMetaParts.length > 0 && (
              <p className="truncate text-[5pt] text-emerald-100">
                {fallbackMetaParts.join(" · ")}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
