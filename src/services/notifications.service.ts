import { apiRequest } from "@/lib/api-client";
import type {
  NotificationFeedResponse,
  RealtimeNotificationRecord,
} from "@/types/api";

export async function fetchNotifications(): Promise<NotificationFeedResponse> {
  const res = await apiRequest<NotificationFeedResponse>("/notifications");
  return res.data ?? { items: [], unreadCount: 0 };
}

export async function markNotificationRead(id: string): Promise<void> {
  await apiRequest(`/notifications/${encodeURIComponent(id)}/read`, {
    method: "PATCH",
  });
}

export async function markAllNotificationsRead(): Promise<void> {
  await apiRequest("/notifications/read-all", {
    method: "PATCH",
  });
}

export async function deleteNotification(id: string): Promise<void> {
  await apiRequest(`/notifications/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function clearAllNotifications(): Promise<void> {
  await apiRequest("/notifications", {
    method: "DELETE",
  });
}

export async function triggerTestNotification(): Promise<RealtimeNotificationRecord | null> {
  const res = await apiRequest<{ notification: RealtimeNotificationRecord }>(
    "/notifications/test",
    {
      method: "POST",
    },
  );
  return res.data?.notification ?? null;
}
