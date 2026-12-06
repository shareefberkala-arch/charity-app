"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Bell, Check, CheckCheck } from "lucide-react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { formatDateTime, translateNotificationText } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/client";
import type { NotificationItem } from "@/types/database";

interface NotificationsListProps {
  userId: string;
  initialNotifications: NotificationItem[];
}

export function NotificationsList({
  userId,
  initialNotifications,
}: NotificationsListProps) {
  const router = useRouter();
  const { locale, t } = useI18n();
  const [notifications, setNotifications] =
    useState<NotificationItem[]>(initialNotifications);
  const [realtimeConnected, setRealtimeConnected] = useState(false);

  const fetchNotifications = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", String(userId))
      .order("created_at", { ascending: false })
      .limit(100);

    if (data) {
      setNotifications(data as NotificationItem[]);
    }
  }, [userId]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`notifications-page:${userId}`)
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

  useEffect(() => {
    if (realtimeConnected) return;
    const timer = setInterval(() => {
      fetchNotifications();
    }, 30_000);
    return () => clearInterval(timer);
  }, [realtimeConnected, fetchNotifications]);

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

  async function handleOpen(item: NotificationItem) {
    if (!item.is_read) {
      await markOneRead(item.id);
    }
    if (item.beneficiary_id) {
      router.push(`/applications/${String(item.beneficiary_id)}`);
    } else {
      router.push("/applications");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {t.notifications.title}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {realtimeConnected
              ? t.notifications.liveConnected
              : t.notifications.pollingFallback}
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <CheckCheck className="h-4 w-4 text-emerald-600" />
            {t.notifications.markAllRead}
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Bell className="mb-2 h-8 w-8 text-slate-300" />
          <p className="text-sm text-slate-500">{t.notifications.emptyState}</p>
        </div>
      ) : (
        <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {notifications.map((item) => (
            <div
              key={item.id}
              className={`flex items-start justify-between gap-3 p-4 transition ${
                item.is_read ? "bg-white" : "bg-emerald-50/40"
              }`}
            >
              <button
                type="button"
                onClick={() => handleOpen(item)}
                className="min-w-0 flex-1 text-left"
              >
                <div className="flex items-center gap-2">
                  {!item.is_read && (
                    <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-600" />
                  )}
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {translateNotificationText(item.title, t) ||
                      t.notifications.defaultTitle}
                  </p>
                </div>
                {item.message && (
                  <p className="mt-1 text-sm text-slate-600">
                    {translateNotificationText(item.message, t)}
                  </p>
                )}
                <p className="mt-1.5 text-xs text-slate-400">
                  {formatDateTime(item.created_at, locale)}
                </p>
              </button>

              {!item.is_read && (
                <button
                  type="button"
                  onClick={() => markOneRead(item.id)}
                  className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  {t.notifications.markRead}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
