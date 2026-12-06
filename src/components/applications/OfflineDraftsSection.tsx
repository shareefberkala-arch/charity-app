"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CloudUpload,
  Loader2,
  MapPin,
  Phone,
  RefreshCw,
  Trash2,
  User,
} from "lucide-react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { useOfflineSync } from "@/components/pwa/OfflineSyncProvider";
import type { OfflineDraftRecord } from "@/lib/offline/db";

interface OfflineDraftsSectionProps {
  userId: string;
}

function OfflineDraftCard({
  draft,
  isOnline,
  onRetry,
  onDiscard,
}: {
  draft: OfflineDraftRecord;
  isOnline: boolean;
  onRetry: (draft: OfflineDraftRecord) => void;
  onDiscard: (localId: string) => void;
}) {
  const { locale, t } = useI18n();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!draft.photoBlob) {
      setPreviewUrl(null);
      return;
    }

    const url = URL.createObjectURL(draft.photoBlob);
    setPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [draft.photoBlob]);

  const locationSummary = useMemo(() => {
    const parts = [draft.divisionName, draft.unitName, draft.payload.place].filter(
      Boolean
    );
    return parts.join(" · ");
  }, [draft.divisionName, draft.unitName, draft.payload.place]);

  const createdLabel = useMemo(() => {
    const dt = new Date(draft.createdAt);
    if (Number.isNaN(dt.getTime())) return "";
    const intlLocale =
      locale === "ml" ? "ml-IN" : locale === "kn" ? "kn-IN" : "en-IN";
    return new Intl.DateTimeFormat(intlLocale, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(dt);
  }, [draft.createdAt, locale]);

  return (
    <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-200 bg-white p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
          {previewUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={previewUrl}
              alt={draft.payload.full_name}
              className="h-full w-full object-cover"
            />
          ) : (
            <User className="h-6 w-6 text-slate-300" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="truncate text-base font-semibold text-slate-900">
              {draft.payload.full_name}
            </p>

            {draft.syncStatus === "syncing" ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                <Loader2 className="h-3 w-3 animate-spin" />
                {t.offline.syncingBadge}
              </span>
            ) : draft.syncStatus === "failed" ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                <AlertCircle className="h-3 w-3" />
                {t.offline.uploadFailedBadge}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                <CloudUpload className="h-3 w-3" />
                {t.offline.waitingToUploadBadge}
              </span>
            )}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
            {draft.payload.phone && (
              <span className="inline-flex items-center gap-1">
                <Phone className="h-3.5 w-3.5 text-slate-400" />
                {draft.payload.phone}
              </span>
            )}
            {locationSummary && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                {locationSummary}
              </span>
            )}
            {draft.payload.aid_type && (
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                {draft.payload.aid_type}
              </span>
            )}
          </div>

          {draft.syncStatus === "failed" && draft.lastError && (
            <p className="mt-2 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
              {draft.lastError}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
        <span className="text-xs text-slate-400">{createdLabel}</span>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/applications/new?localDraft=${encodeURIComponent(draft.localId)}`}
            className="inline-flex min-h-9 items-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            {t.offline.offlineEditDraftLabel}
          </Link>

          {draft.syncStatus !== "syncing" && (
            <button
              type="button"
              onClick={() => onRetry(draft)}
              disabled={!isOnline}
              className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-emerald-600 px-3 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {t.offline.retryUploadButton}
            </button>
          )}

          <button
            type="button"
            onClick={() => onDiscard(draft.localId)}
            disabled={draft.syncStatus === "syncing"}
            className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {t.offline.removeLocalDraftButton}
          </button>
        </div>
      </div>
    </div>
  );
}

export function OfflineDraftsSection({ userId }: OfflineDraftsSectionProps) {
  const router = useRouter();
  const { t } = useI18n();
  const { isOnline, offlineDrafts, retryDraft, discardDraft } = useOfflineSync();

  const userDrafts = useMemo(
    () =>
      offlineDrafts.filter((draft) => String(draft.userId) === String(userId)),
    [offlineDrafts, userId]
  );

  const prevCountRef = useRef(userDrafts.length);

  useEffect(() => {
    if (prevCountRef.current > userDrafts.length && isOnline) {
      router.refresh();
    }
    prevCountRef.current = userDrafts.length;
  }, [userDrafts.length, isOnline, router]);

  if (userDrafts.length === 0) {
    return null;
  }

  return (
    <section className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CloudUpload className="h-4 w-4 text-amber-700" />
          <h2 className="text-sm font-bold text-amber-950">
            {t.offline.offlineDraftsSectionTitle}
          </h2>
        </div>
        <span className="rounded-full bg-amber-200/80 px-2.5 py-0.5 text-xs font-semibold text-amber-950">
          {userDrafts.length}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {userDrafts.map((draft) => (
          <OfflineDraftCard
            key={draft.localId}
            draft={draft}
            isOnline={isOnline}
            onRetry={(item) => {
              void retryDraft(item).then(() => router.refresh());
            }}
            onDiscard={(id) => {
              void discardDraft(id);
            }}
          />
        ))}
      </div>
    </section>
  );
}
