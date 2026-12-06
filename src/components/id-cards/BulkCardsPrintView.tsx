"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, Printer } from "lucide-react";
import {
  IdCardBack,
  IdCardFront,
  type CardRenderData,
} from "@/components/id-cards/IdCardFace";
import { useI18n } from "@/components/i18n/I18nProvider";

interface BulkCardsPrintViewProps {
  cards: CardRenderData[];
  wasTruncated: boolean;
}

const CARDS_PER_SHEET = 8; // 2 columns x 4 rows per A4 sheet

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

function CutMarkCell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative inline-block p-[1.5mm]">
      {/* Thin corner cut marks */}
      <span className="pointer-events-none absolute left-0 top-0 h-[2.5mm] w-[2.5mm] border-l border-t border-slate-500" />
      <span className="pointer-events-none absolute right-0 top-0 h-[2.5mm] w-[2.5mm] border-r border-t border-slate-500" />
      <span className="pointer-events-none absolute bottom-0 left-0 h-[2.5mm] w-[2.5mm] border-b border-l border-slate-500" />
      <span className="pointer-events-none absolute bottom-0 right-0 h-[2.5mm] w-[2.5mm] border-b border-r border-slate-500" />
      {children}
    </div>
  );
}

export function BulkCardsPrintView({
  cards,
  wasTruncated,
}: BulkCardsPrintViewProps) {
  const { t } = useI18n();
  const printAreaRef = useRef<HTMLDivElement | null>(null);
  const [imagesReady, setImagesReady] = useState(false);

  const sheets = useMemo(() => {
    const result: {
      sheetIndex: number;
      frontCards: CardRenderData[];
      backSlots: Array<CardRenderData | null>;
    }[] = [];

    for (let i = 0; i < cards.length; i += CARDS_PER_SHEET) {
      const chunk = cards.slice(i, i + CARDS_PER_SHEET);
      // Swap each 2-column row [left, right] -> [right, left] on the back sheet
      // so backs line up behind their fronts when printed double-sided (long-edge flip).
      const backSlots: Array<CardRenderData | null> = [];
      for (let r = 0; r < chunk.length; r += 2) {
        const left = chunk[r] ?? null;
        const right = chunk[r + 1] ?? null;
        backSlots.push(right, left);
      }

      result.push({
        sheetIndex: Math.floor(i / CARDS_PER_SHEET) + 1,
        frontCards: chunk,
        backSlots,
      });
    }

    return result;
  }, [cards]);

  useEffect(() => {
    let active = true;
    waitForImagesAndFonts(printAreaRef.current).then(() => {
      if (active) setImagesReady(true);
    });
    return () => {
      active = false;
    };
  }, [cards]);

  async function handlePrint() {
    await waitForImagesAndFonts(printAreaRef.current);
    window.print();
  }

  return (
    <div className="space-y-6">
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm;
          }
          html, body {
            background: #ffffff !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .a4-sheet {
            break-after: page;
            page-break-after: always;
            box-shadow: none !important;
            border: none !important;
            padding: 0 !important;
            margin: 0 auto !important;
          }
          .a4-sheet:last-child {
            break-after: auto;
            page-break-after: auto;
          }
        }
      `}</style>

      {/* Screen Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3">
          <Link
            href="/id-cards"
            aria-label={t.idCards.backToCards}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
              {t.idCards.bulkPrintTitle}
            </h1>
            <p className="text-xs text-slate-500">
              {t.idCards.bulkPrintSubtitle} ({cards.length}{" "}
              {t.idCards.selectedCount})
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handlePrint}
          disabled={!imagesReady || cards.length === 0}
          className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
        >
          <Printer className="h-4 w-4" />
          {imagesReady
            ? t.idCards.printSavePdfButton
            : t.idCards.waitingForImages}
        </button>
      </div>

      {wasTruncated && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 print:hidden">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
          <span>{t.idCards.bulkLimitTruncated}</span>
        </div>
      )}

      {cards.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500 print:hidden">
          {t.idCards.noCardsSelected}
        </div>
      ) : (
        <div ref={printAreaRef} className="space-y-8 print:space-y-0">
          {sheets.map((sheet) => (
            <div key={sheet.sheetIndex} className="space-y-8 print:space-y-0">
              {/* Front A4 Sheet */}
              <section className="a4-sheet mx-auto w-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500 print:hidden">
                  {t.idCards.sheetFrontTitle} #{sheet.sheetIndex}
                </p>
                <div className="grid grid-cols-2 gap-[4mm]">
                  {sheet.frontCards.map((card) => (
                    <CutMarkCell key={card.id}>
                      <IdCardFront card={card} forSheet />
                    </CutMarkCell>
                  ))}
                </div>
              </section>

              {/* Back A4 Sheet (mirrored columns for duplex printing) */}
              <section className="a4-sheet mx-auto w-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500 print:hidden">
                  {t.idCards.sheetBackTitle} #{sheet.sheetIndex}
                </p>
                <div className="grid grid-cols-2 gap-[4mm]">
                  {sheet.backSlots.map((card, idx) =>
                    card ? (
                      <CutMarkCell key={card.id}>
                        <IdCardBack card={card} forSheet />
                      </CutMarkCell>
                    ) : (
                      <div
                        key={`empty-${idx}`}
                        className="h-[57mm] w-[88.6mm]"
                      />
                    )
                  )}
                </div>
              </section>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
