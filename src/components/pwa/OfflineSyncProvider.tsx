"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/components/i18n/I18nProvider";
import {
  OFFLINE_DRAFTS_CHANGED_EVENT,
  deleteOfflineDraft,
  listOfflineDraftsForUser,
  type OfflineDraftRecord,
} from "@/lib/offline/db";
import {
  retrySingleOfflineDraft,
  syncAllOfflineDraftsForUser,
} from "@/lib/offline/sync";

interface OfflineSyncContextValue {
  isOnline: boolean;
  justCameOnline: boolean;
  updateAvailable: boolean;
  applyAppUpdate: () => void;
  activeUserId: string | null;
  setActiveUserId: (userId: string | null) => void;
  offlineDrafts: OfflineDraftRecord[];
  isSyncing: boolean;
  syncAllNow: () => Promise<void>;
  retryDraft: (draft: OfflineDraftRecord) => Promise<void>;
  discardDraft: (localId: string) => Promise<void>;
}

const OfflineSyncContext = createContext<OfflineSyncContextValue>({
  isOnline: true,
  justCameOnline: false,
  updateAvailable: false,
  applyAppUpdate: () => {},
  activeUserId: null,
  setActiveUserId: () => {},
  offlineDrafts: [],
  isSyncing: false,
  syncAllNow: async () => {},
  retryDraft: async () => {},
  discardDraft: async () => {},
});

export function OfflineSyncProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { t } = useI18n();

  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [justCameOnline, setJustCameOnline] = useState<boolean>(false);
  const [updateAvailable, setUpdateAvailable] = useState<boolean>(false);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(
    null
  );

  const [activeUserId, setActiveUserId] = useState<string | null>(null);
  const [offlineDrafts, setOfflineDrafts] = useState<OfflineDraftRecord[]>([]);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  const prevOnlineRef = useRef<boolean>(true);
  const reloadingForUpdateRef = useRef<boolean>(false);

  const refreshLocalDrafts = useCallback(async () => {
    if (!activeUserId) {
      setOfflineDrafts([]);
      return;
    }
    const list = await listOfflineDraftsForUser(activeUserId);
    setOfflineDrafts(list);
  }, [activeUserId]);

  const syncAllNow = useCallback(async () => {
    if (!activeUserId || (typeof navigator !== "undefined" && !navigator.onLine)) {
      return;
    }
    setIsSyncing(true);
    try {
      const res = await syncAllOfflineDraftsForUser(
        activeUserId,
        t.app.unexpectedError
      );
      await refreshLocalDrafts();
      if (res.uploaded > 0) {
        router.refresh();
      }
    } finally {
      setIsSyncing(false);
    }
  }, [activeUserId, refreshLocalDrafts, router, t.app.unexpectedError]);

  const retryDraft = useCallback(
    async (draft: OfflineDraftRecord) => {
      if (typeof navigator !== "undefined" && !navigator.onLine) return;
      setIsSyncing(true);
      try {
        const ok = await retrySingleOfflineDraft(draft, t.app.unexpectedError);
        await refreshLocalDrafts();
        if (ok) {
          router.refresh();
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [refreshLocalDrafts, router, t.app.unexpectedError]
  );

  const discardDraft = useCallback(
    async (localId: string) => {
      await deleteOfflineDraft(localId);
      await refreshLocalDrafts();
    },
    [refreshLocalDrafts]
  );

  // Track online/offline state
  useEffect(() => {
    if (typeof window === "undefined") return;
    const initialOnline = navigator.onLine;
    prevOnlineRef.current = initialOnline;
    setIsOnline(initialOnline);

    let clearBannerTimer: number | null = null;

    const handleOnline = () => {
      const wasOffline = !prevOnlineRef.current;
      prevOnlineRef.current = true;
      setIsOnline(true);

      if (wasOffline) {
        setJustCameOnline(true);
        if (clearBannerTimer) window.clearTimeout(clearBannerTimer);
        clearBannerTimer = window.setTimeout(() => {
          setJustCameOnline(false);
        }, 5000);
      }
    };

    const handleOffline = () => {
      prevOnlineRef.current = false;
      setIsOnline(false);
      setJustCameOnline(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      if (clearBannerTimer) window.clearTimeout(clearBannerTimer);
    };
  }, []);

  // Load drafts for current user & listen for local IndexedDB updates
  useEffect(() => {
    refreshLocalDrafts();

    const handler = () => {
      refreshLocalDrafts();
    };
    window.addEventListener(OFFLINE_DRAFTS_CHANGED_EVENT, handler);
    return () => {
      window.removeEventListener(OFFLINE_DRAFTS_CHANGED_EVENT, handler);
    };
  }, [refreshLocalDrafts]);

  // Auto-sync drafts on sign-in or whenever browser comes online
  useEffect(() => {
    if (!activeUserId || !isOnline) return;
    syncAllNow();
  }, [activeUserId, isOnline, syncAllNow]);

  // Register Service Worker & watch for deployed app updates
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    const enableSw =
      process.env.NODE_ENV === "production" ||
      process.env.NEXT_PUBLIC_ENABLE_SW === "true";

    if (!enableSw) return;

    let registrationRef: ServiceWorkerRegistration | null = null;

    const handleControllerChange = () => {
      if (reloadingForUpdateRef.current) {
        window.location.reload();
      }
    };

    navigator.serviceWorker.addEventListener(
      "controllerchange",
      handleControllerChange
    );

    const watchWaiting = (reg: ServiceWorkerRegistration) => {
      if (reg.waiting) {
        setWaitingWorker(reg.waiting);
        setUpdateAvailable(true);
      }
    };

    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((reg) => {
        registrationRef = reg;
        watchWaiting(reg);

        reg.addEventListener("updatefound", () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener("statechange", () => {
            if (
              installing.state === "installed" &&
              navigator.serviceWorker.controller
            ) {
              setWaitingWorker(installing);
              setUpdateAvailable(true);
            }
          });
        });
      })
      .catch(() => {
        // Ignore registration errors in unsupported contexts.
      });

    const handleFocusUpdateCheck = () => {
      if (navigator.onLine) {
        registrationRef?.update().catch(() => {});
      }
    };
    window.addEventListener("focus", handleFocusUpdateCheck);

    return () => {
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        handleControllerChange
      );
      window.removeEventListener("focus", handleFocusUpdateCheck);
    };
  }, []);

  const applyAppUpdate = useCallback(() => {
    if (!waitingWorker) {
      window.location.reload();
      return;
    }
    reloadingForUpdateRef.current = true;
    waitingWorker.postMessage({ type: "SKIP_WAITING" });
  }, [waitingWorker]);

  const value = useMemo<OfflineSyncContextValue>(
    () => ({
      isOnline,
      justCameOnline,
      updateAvailable,
      applyAppUpdate,
      activeUserId,
      setActiveUserId,
      offlineDrafts,
      isSyncing,
      syncAllNow,
      retryDraft,
      discardDraft,
    }),
    [
      isOnline,
      justCameOnline,
      updateAvailable,
      applyAppUpdate,
      activeUserId,
      offlineDrafts,
      isSyncing,
      syncAllNow,
      retryDraft,
      discardDraft,
    ]
  );

  return (
    <OfflineSyncContext.Provider value={value}>
      {updateAvailable && (
        <div
          role="status"
          className="fixed bottom-16 right-4 z-50 flex items-center gap-3 rounded-2xl border border-emerald-300 bg-emerald-900 px-4 py-3 text-xs font-medium text-white shadow-xl md:bottom-4 print:hidden"
        >
          <span>{t.offline.updateAvailable}</span>
          <button
            type="button"
            onClick={applyAppUpdate}
            className="min-h-8 rounded-lg bg-white px-3 text-xs font-bold text-emerald-900 transition hover:bg-emerald-50"
          >
            {t.offline.reloadButton}
          </button>
        </div>
      )}
      {children}
    </OfflineSyncContext.Provider>
  );
}

export function useOfflineSync(): OfflineSyncContextValue {
  return useContext(OfflineSyncContext);
}
