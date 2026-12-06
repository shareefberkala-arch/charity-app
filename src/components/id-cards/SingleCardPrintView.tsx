"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Printer } from "lucide-react";
import {
  IdCardBack,
  IdCardFront,
  type CardRenderData,
} from "@/components/id-cards/IdCardFace";
import { useI18n } from "@/components/i18n/I18nProvider";

interface SingleCardPrintViewProps {
  card: CardRenderData;
  backHref: string;
}

async function waitForImagesAndFonts(container: HTMLElement | null) {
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

export function SingleCardPrintView({
  card,
  backHref,
}: SingleCardPrintViewProps) {
  const { t } = useI18n();
  const printAreaRef = useRef<HTMLDivElement | null>(null);
  const [imagesReady, setImagesReady] = useState(false);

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
            size: 85.6mm 54mm;
            margin: 0;
          }
          html, body {
            background: #ffffff !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .cr80-print-page {
            width: 85.6mm;
            height: 54mm;
            break-after: page;
            page-break-after: always;
          }
          .cr80-print-page:last-child {
            break-after: auto;
            page-break-after: auto;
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

      {/* Printable Cards Container */}
      <div
        ref={printAreaRef}
        className="flex flex-col items-center gap-6 md:flex-row md:items-start md:justify-center print:block print:gap-0"
      >
        <div className="cr80-print-page flex flex-col items-center">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 print:hidden">
            {t.idCards.frontLabel}
          </p>
          <IdCardFront card={card} />
        </div>

        <div className="cr80-print-page flex flex-col items-center">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 print:hidden">
            {t.idCards.backLabel}
          </p>
          <IdCardBack card={card} />
        </div>
      </div>
    </div>
  );
}
