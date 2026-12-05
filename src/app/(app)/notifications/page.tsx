import { NotificationsList } from "@/components/notifications/NotificationsList";
import { getCurrentUserProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { NotificationItem } from "@/types/database";

export default async function NotificationsPage() {
  const { profile } = await getCurrentUserProfile();
  if (!profile) return null;

  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", String(profile.id))
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <NotificationsList
      userId={String(profile.id)}
      initialNotifications={(data as NotificationItem[]) ?? []}
    />
  );
}
