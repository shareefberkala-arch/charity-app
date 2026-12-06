"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Clock } from "lucide-react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { securityConfig } from "@/lib/config/security";
import { clearOfflineStorageAndCaches } from "@/lib/offline/cleanup";
import { createClient } from "@/lib/supabase/client";

export const LAST_ACTIVITY_STORAGE_KEY = "charity_care_last_activity";

const TIMEOUT_MS = securityConfig.inactivityTimeoutMinutes * 60 * 1000;
const WARNING_MS = securityConfig.inactivityWarningMinutes * 60 * 1000;

export function markSessionActivity() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(Date.now()));
  } catch {
    // Ignore storage errors in restricted modes.
  }
}

export function clearSessionActivity() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(LAST_ACTIVITY_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export function SessionTimeoutGuard() {
  const { t } = useI18n();
  const [showWarning, setShowWarning] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(120);
  const signingOutRef = useRef(false);
  const lastWriteRef = useRef(0);

  const performTimeoutSignOut = useCallback(async () => {
    if (signingOutRef.current) return;
    signingOutRef.current = true;
    clearSessionActivity();
    await clearOfflineStorageAndCaches();
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.assign("/login?timeout=1");
  }, []);

  const readLastActivity = useCallback((): number => {
    try {
      const raw = window.localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY);
      if (!raw) return Date.now();
      const parsed = Number(raw);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : Date.now();
    } catch {
      return Date.now();
    }
  }, []);

  const checkInactivity = useCallback(() => {
    const elapsed = Date.now() - readLastActivity();
    if (elapsed >= TIMEOUT_MS) {
      performTimeoutSignOut();
      return;
    }
    if (elapsed >= WARNING_MS) {
      setShowWarning(true);
      setRemainingSeconds(
        Math.max(1, Math.ceil((TIMEOUT_MS - elapsed) / 1000))
      );
    } else {
      setShowWarning(false);
    }
  }, [performTimeoutSignOut, readLastActivity]);

  const handleStaySignedIn = useCallback(async () => {
    lastWriteRef.current = Date.now();
    markSessionActivity();
    setShowWarning(false);
    try {
      const supabase = createClient();
      await supabase.auth.getSession();
    } catch {
      // Ignore transient refresh failure; local timer reset still applies.
    }
  }, []);

  useEffect(() => {
    // Check immediately on mount (catches closed-tab long absence).
    try {
      const existing = window.localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY);
      if (existing) {
        const parsed = Number(existing);
        if (Number.isFinite(parsed) && Date.now() - parsed >= TIMEOUT_MS) {
          performTimeoutSignOut();
          return;
        }
      } else {
        markSessionActivity();
      }
    } catch {
      // Ignore storage errors.
    }

    const recordActivity = () => {
      // Once the warning modal is visible, require clicking "Stay Signed In".
      if (showWarning) return;
      const now = Date.now();
      if (now - lastWriteRef.current < 5000) return;
      lastWriteRef.current = now;
      markSessionActivity();
    };

    const events = [
      "mousedown",
      "keydown",
      "touchstart",
      "scroll",
      "click",
    ] as const;

    events.forEach((evt) =>
      window.addEventListener(evt, recordActivity, { passive: true })
    );

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        checkInactivity();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    const handleStorage = (e: StorageEvent) => {
      if (e.key === LAST_ACTIVITY_STORAGE_KEY) {
        checkInactivity();
      }
    };
    window.addEventListener("storage", handleStorage);

    const interval = window.setInterval(checkInactivity, 1000);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, recordActivity));
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("storage", handleStorage);
      window.clearInterval(interval);
    };
  }, [checkInactivity, performTimeoutSignOut, showWarning]);

  if (!showWarning) return null;

  const mins = Math.floor(remainingSeconds / 60);
  const secs = String(remainingSeconds % 60).padStart(2, "0");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-timeout-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4 print:hidden"
    >
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <h2
              id="session-timeout-title"
              className="text-base font-bold text-slate-900"
            >
              {t.sessionTimeout.warningTitle}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {t.sessionTimeout.warningBody}{" "}
              <span className="font-mono font-bold text-slate-900">
                {mins}:{secs}
              </span>
              .
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={handleStaySignedIn}
            className="min-h-11 flex-1 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700"
          >
            {t.sessionTimeout.staySignedIn}
          </button>
          <button
            type="button"
            onClick={performTimeoutSignOut}
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            {t.sessionTimeout.signOutNow}
          </button>
        </div>
      </div>
    </div>
  );
}
