import { apiRequest } from "@/lib/api-client";
import type {
  PaginationMeta,
  SupportConversationRecord,
  SupportConversationStatus,
  SupportInboxSummary,
  SupportMessageRecord,
} from "@/types/api";

export async function fetchSupportInbox(params?: {
  page?: number;
  limit?: number;
  status?: SupportConversationStatus;
  search?: string;
}): Promise<{
  items: SupportConversationRecord[];
  summary: SupportInboxSummary;
  meta: PaginationMeta;
}> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.status) qs.set("status", params.status);
  if (params?.search) qs.set("search", params.search);
  const queryStr = qs.toString();

  const res = await apiRequest<{
    items: SupportConversationRecord[];
    summary: SupportInboxSummary;
  }>(`/support-chat/admin${queryStr ? `?${queryStr}` : ""}`);

  return {
    items: res.data?.items ?? [],
    summary: res.data?.summary ?? {
      openCount: 0,
      pendingCount: 0,
      resolvedCount: 0,
      totalUnread: 0,
    },
    meta: res.meta ?? { page: 1, limit: 30, total: 0, totalPages: 0 },
  };
}

export async function fetchSupportConversation(
  id: string,
): Promise<SupportConversationRecord> {
  const res = await apiRequest<{ conversation: SupportConversationRecord }>(
    `/support-chat/admin/${encodeURIComponent(id)}`,
  );
  return res.data!.conversation;
}

export async function replySupportConversation(
  id: string,
  body: string,
): Promise<SupportMessageRecord> {
  const res = await apiRequest<{ message: SupportMessageRecord }>(
    `/support-chat/admin/${encodeURIComponent(id)}/reply`,
    {
      method: "POST",
      body: { body },
    },
  );
  return res.data!.message;
}

export async function updateSupportConversationStatus(
  id: string,
  payload: { status?: SupportConversationStatus; assignToMe?: boolean },
): Promise<SupportConversationRecord> {
  const res = await apiRequest<{ conversation: SupportConversationRecord }>(
    `/support-chat/admin/${encodeURIComponent(id)}/status`,
    {
      method: "PATCH",
      body: payload,
    },
  );
  return res.data!.conversation;
}

export async function setAdminSupportReadState(
  id: string,
  seen: boolean,
): Promise<{ id: string; unreadForAdmin: number }> {
  const res = await apiRequest<{
    conversation: { id: string; unreadForAdmin: number };
  }>(`/support-chat/admin/${encodeURIComponent(id)}/read`, {
    method: "PATCH",
    body: { seen },
  });
  return res.data?.conversation ?? { id, unreadForAdmin: seen ? 0 : 1 };
}
