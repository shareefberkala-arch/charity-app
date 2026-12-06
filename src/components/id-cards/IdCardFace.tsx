"use client";

import { User } from "lucide-react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { orgConfig } from "@/lib/config/org";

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

export function IdCardFront({
  card,
  forSheet = false,
}: {
  card: CardRenderData;
  forSheet?: boolean;
}) {
  const { t } = useI18n();
  return (
    <div
      className={`box-border flex h-[54mm] w-[85.6mm] flex-col overflow-hidden bg-white text-slate-900 ${
        forSheet
          ? "border border-dashed border-slate-400"
          : "rounded-[2.5mm] border border-slate-300 shadow-sm print:rounded-none print:border-slate-300 print:shadow-none"
      }`}
    >
      {/* Header */}
      <div className="flex items-center gap-[2.2mm] bg-emerald-600 px-[3.2mm] py-[1.8mm] text-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={orgConfig.logoPath}
          alt={orgConfig.name}
          className="h-[6.5mm] w-[6.5mm] shrink-0 rounded-[1mm] bg-white p-[0.4mm] object-contain"
        />
        <div className="min-w-0 leading-tight">
          <p className="truncate text-[10pt] font-bold tracking-tight">
            {orgConfig.name}
          </p>
          <p className="truncate text-[6.5pt] leading-snug text-emerald-100">
            {t.idCards.cardTagline}
          </p>
        </div>
      </div>

      {/* Body */}
      <div className="flex min-h-0 flex-1 items-center gap-[3mm] px-[3.2mm] py-[2.4mm]">
        <div className="flex h-[27mm] w-[21.5mm] shrink-0 items-center justify-center overflow-hidden rounded-[1.5mm] border border-slate-200 bg-slate-50">
          {card.signedPhotoUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={card.signedPhotoUrl}
              alt={card.fullName}
              className="h-full w-full object-cover"
            />
          ) : (
            <User className="h-8 w-8 text-slate-300" />
          )}
        </div>

        <div className="flex h-full min-w-0 flex-1 flex-col justify-between py-[0.4mm]">
          <div>
            <p className="line-clamp-2 text-[9.5pt] font-bold leading-snug text-slate-900">
              {card.fullName}
            </p>
            <p className="mt-[1mm] inline-block rounded-[1mm] border border-emerald-200 bg-emerald-50 px-[1.5mm] py-[0.3mm] font-mono text-[8pt] font-bold text-emerald-900">
              {card.idNumber}
            </p>
          </div>

          <div className="space-y-[0.35mm] text-[6.3pt] leading-tight text-slate-700">
            <p className="truncate">
              <span className="font-semibold text-slate-500">
                {t.idCards.districtLabel}:{" "}
              </span>
              <span className="font-medium text-slate-900">
                {card.districtLabel}
              </span>
            </p>
            <p className="truncate">
              <span className="font-semibold text-slate-500">
                {t.idCards.divisionLabel}:{" "}
              </span>
              <span className="font-medium text-slate-900">
                {card.divisionLabel || "—"}
              </span>
            </p>
            <p className="truncate">
              <span className="font-semibold text-slate-500">
                {t.idCards.unitLabel}:{" "}
              </span>
              <span className="font-medium text-slate-900">
                {card.unitLabel || "—"}
              </span>
            </p>
            {card.teamCode && (
              <p className="truncate">
                <span className="font-semibold text-slate-500">
                  {t.idCards.teamCodeLabel}:{" "}
                </span>
                <span className="font-medium text-slate-900">
                  {card.teamCode}
                </span>
              </p>
            )}
            <p className="truncate">
              <span className="font-semibold text-slate-500">
                {t.idCards.issuedLabel}:{" "}
              </span>
              <span className="font-medium text-slate-900">
                {card.issueDate}
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Accent */}
      <div className="h-[1.5mm] w-full bg-emerald-600" />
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
  const { t } = useI18n();
  return (
    <div
      className={`box-border flex h-[54mm] w-[85.6mm] flex-col justify-between overflow-hidden bg-white p-[3.2mm] text-slate-900 ${
        forSheet
          ? "border border-dashed border-slate-400"
          : "rounded-[2.5mm] border border-slate-300 shadow-sm print:rounded-none print:border-slate-300 print:shadow-none"
      }`}
    >
      {/* Top header */}
      <div className="flex items-center justify-between border-b border-emerald-200 pb-[1.2mm]">
        <span className="text-[8.5pt] font-bold text-emerald-800">
          {orgConfig.name}
        </span>
        <span className="font-mono text-[7pt] font-semibold text-slate-600">
          {card.idNumber}
        </span>
      </div>

      {/* Middle: Contact + Signature & QR */}
      <div className="flex min-h-0 flex-1 items-center justify-between gap-[3mm] py-[1.5mm]">
        <div className="flex h-full min-w-0 flex-1 flex-col justify-between py-[0.5mm]">
          <p className="text-[7pt] leading-snug text-slate-600">
            {orgConfig.contactLine}
          </p>

          <div className="pt-[2mm]">
            <div className="w-[34mm] border-t border-slate-400 pt-[0.8mm]">
              <p className="text-[6.5pt] font-medium leading-snug text-slate-600">
                {t.idCards.signatureLabel}
              </p>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-center justify-center">
          <div
            className="h-[24mm] w-[24mm] rounded-[1.2mm] border border-slate-200 bg-white p-[0.8mm] [&>svg]:h-full [&>svg]:w-full"
            dangerouslySetInnerHTML={{ __html: card.qrSvg }}
          />
          <p className="mt-[0.8mm] max-w-[26mm] text-center text-[6pt] font-semibold leading-tight text-slate-700">
            {t.idCards.scanToVerify}
          </p>
        </div>
      </div>

      {/* Bottom Accent */}
      <div className="-mx-[3.2mm] -mb-[3.2mm] h-[1.5mm] bg-emerald-600" />
    </div>
  );
}
