"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { useI18n } from "@/components/i18n/I18nProvider";
import {
  formatDate,
  translateNotificationText,
  type Locale,
  type Translations,
} from "@/lib/i18n";
import { createClient } from "@/lib/supabase/client";
import type { NotificationItem } from "@/types/database";

interface NotificationBellProps {
  userId: string;
  initialNotifications: NotificationItem[];
}

function formatRelativeTime(
  isoString: string,
  t: Translations,
  locale: Locale
): string {
  const timestamp = Date.parse(isoString);
  if (Number.isNaN(timestamp)) return "";
  const diffSeconds = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSeconds < 60) return t.notifications.justNow;
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d`;
  return formatDate(new Date(timestamp), locale);
}

export function NotificationBell({
  userId,
  initialNotifications,
}: NotificationBellProps) {
  const router = useRouter();
  const { locale, t } = useI18n();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [notifications, setNotifications] =
    useState<NotificationItem[]>(initialNotifications);
  const [open, setOpen] = useState(false);
  const [realtimeConnected, setRealtimeConnected] = useState(false);

  const fetchNotifications = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", String(userId))
      .order("created_at", { ascending: false })
      .limit(25);

    if (data) {
      setNotifications(data as NotificationItem[]);
    }
  }, [userId]);

  useEffect(() => {
    const supabase = createClient();
    const suffix =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : Math.random().toString(36).slice(2);
    const channel = supabase
      .channel(`notifications:${userId}:${suffix}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        () => {
          fetchNotifications();
        }
      )
      .subscribe((status) => {
        setRealtimeConnected(status === "SUBSCRIBED");
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, fetchNotifications]);

  // Poll every 30s as a fallback whenever Realtime is disconnected.
  useEffect(() => {
    if (realtimeConnected) return;

    const timer = setInterval(() => {
      fetchNotifications();
    }, 30_000);

    return () => clearInterval(timer);
  }, [realtimeConnected, fetchNotifications]);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  async function markOneRead(id: string) {
    setNotifications((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, is_read: true } : item
      )
    );
    const supabase = createClient();
    await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", String(id));
  }

  async function handleMarkAllRead() {
    if (unreadCount === 0) return;
    setNotifications((prev) => prev.map((item) => ({ ...item, is_read: true })));
    const supabase = createClient();
    await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", String(userId))
      .eq("is_read", false);
  }

  async function handleOpenNotification(item: NotificationItem) {
    if (!item.is_read) {
      await markOneRead(item.id);
    }
    setOpen(false);
    if (item.beneficiary_id) {
      router.push(`/applications/${String(item.beneficiary_id)}`);
    } else {
      router.push("/applications");
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={t.notifications.title}
        aria-expanded={open}
        className="relative flex h-9 w-8 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 sm:h-11 sm:w-11"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute right-1.5 top-1.5 flex min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-4 text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-x-3 top-16 z-50 rounded-2xl border border-slate-200 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                {t.notifications.title}
              </h2>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                  realtimeConnected
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    realtimeConnected ? "bg-emerald-500" : "bg-slate-400"
                  }`}
                />
                {realtimeConnected
                  ? t.notifications.liveConnected
                  : t.notifications.pollingFallback}
              </span>
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                {t.notifications.markAllRead}
              </button>
            )}
          </div>

          <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-slate-500">
                {t.notifications.emptyState}
              </p>
            ) : (
              notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleOpenNotification(item)}
                  className={`flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-slate-50 ${
                    item.is_read ? "bg-white" : "bg-emerald-50/40"
                  }`}
                >
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      item.is_read ? "bg-transparent" : "bg-emerald-600"
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {translateNotificationText(item.title, t) ||
                          t.notifications.defaultTitle}
                      </p>
                      <span className="shrink-0 text-[11px] text-slate-400">
                        {formatRelativeTime(item.created_at, t, locale)}
                      </span>
                    </div>
                    {item.message && (
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">
                        {translateNotificationText(item.message, t)}
                      </p>
                    )}
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="border-t border-slate-100 px-4 py-2.5 text-center">
            <Link
              href="/notifications"
              onClick={() => setOpen(false)}
              className="block py-1 text-xs font-semibold text-emerald-700 hover:underline"
            >
              {t.notifications.viewAll}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
