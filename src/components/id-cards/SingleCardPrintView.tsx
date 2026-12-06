"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, Printer } from "lucide-react";
import {
  CardCutGuide,
  IdCardBack,
  IdCardFront,
  waitForImagesAndFonts,
  type CardRenderData,
} from "@/components/id-cards/IdCardFace";
import { useI18n } from "@/components/i18n/I18nProvider";

interface SingleCardPrintViewProps {
  card: CardRenderData;
  backHref: string;
}

export function SingleCardPrintView({
  card,
  backHref,
}: SingleCardPrintViewProps) {
  const { t } = useI18n();
  const printAreaRef = useRef<HTMLDivElement | null>(null);
  const [imagesReady, setImagesReady] = useState(false);
  const isCancelled = card.cardStatus === "cancelled";

  useEffect(() => {
    let active = true;
    waitForImagesAndFonts(printAreaRef.current).then(() => {
      if (active) setImagesReady(true);
    });
    return () => {
      active = false;
    };
  }, [card]);

  async function handlePrint() {
    await waitForImagesAndFonts(printAreaRef.current);
    window.print();
  }

  return (
    <div className="space-y-6">
      <style>{`
        @media print {
          @page {
            size: A4 landscape;
            margin: 10mm;
          }
          html, body {
            background: #ffffff !important;
            margin: 0 !important;
            padding: 0 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `}</style>

      {/* Screen Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3">
          <Link
            href={backHref}
            aria-label={t.idCards.backToCards}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
              {t.idCards.cardTitle}
            </h1>
            <p className="text-xs text-slate-500">{t.idCards.cardSubtitle}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={handlePrint}
          disabled={!imagesReady}
          className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
        >
          <Printer className="h-4 w-4" />
          {imagesReady
            ? t.idCards.printSavePdfButton
            : t.idCards.waitingForImages}
        </button>
      </div>

      {/* Cancelled Card Notice */}
      {isCancelled && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-red-300 bg-red-50 p-4 text-sm text-red-900"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <div>
            <p className="font-bold">{t.idCards.cancelledPageNoticeTitle}</p>
            <p className="mt-0.5 text-red-800">
              {t.idCards.cancelledPageNoticeBody}
            </p>
          </div>
        </div>
      )}

      {/* Printable Cards Container: side by side, 10mm gap, centred on A4 */}
      <div
        ref={printAreaRef}
        className="flex flex-col items-center gap-6 overflow-x-auto py-1 md:flex-row md:items-start md:justify-center md:gap-[10mm] print:flex print:min-h-[186mm] print:w-full print:break-inside-avoid print:flex-row print:items-center print:justify-center print:gap-[10mm] print:overflow-visible print:py-0"
      >
        <div className="flex flex-col items-center">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 print:hidden">
            {t.idCards.frontLabel}
          </p>
          <CardCutGuide>
            <IdCardFront card={card} forSheet />
          </CardCutGuide>
        </div>

        <div className="flex flex-col items-center">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 print:hidden">
            {t.idCards.backLabel}
          </p>
          <CardCutGuide>
            <IdCardBack card={card} forSheet />
          </CardCutGuide>
        </div>
      </div>
    </div>
  );
}
