import { cache } from "react";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { timeAsync } from "@/lib/perf/timing";
import { createClient } from "@/lib/supabase/server";
import type { NotificationItem } from "@/types/database";

const NOTIFICATION_SELECT =
  "id, user_id, beneficiary_id, title, message, is_read, created_at";

const loadInitialNotifications = cache(
  async (userId: string): Promise<NotificationItem[]> => {
    const supabase = await createClient();
    const { data } = await timeAsync("layout.notifications", async () =>
      await supabase
        .from("notifications")
        .select(NOTIFICATION_SELECT)
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(25)
    );
    return (data as NotificationItem[]) ?? [];
  }
);

export async function AsyncNotificationBell({ userId }: { userId: string }) {
  const initialNotifications = await loadInitialNotifications(userId);
  return (
    <NotificationBell
      userId={userId}
      initialNotifications={initialNotifications}
    />
  );
}
