import { apiRequest } from "@/lib/api-client";
import type { AuditLogRecord, PaginationMeta } from "@/types/api";

export async function fetchAuditLogs(params?: {
  page?: number;
  limit?: number;
  action?: string;
  entityType?: string;
  search?: string;
}): Promise<{ items: AuditLogRecord[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.action) qs.set("action", params.action);
  if (params?.entityType) qs.set("entityType", params.entityType);
  if (params?.search) qs.set("search", params.search);

  const query = qs.toString();
  const res = await apiRequest<{ auditLogs: AuditLogRecord[] }>(
    `/audit-logs${query ? `?${query}` : ""}`,
  );

  return {
    items: res.data?.auditLogs ?? [],
    meta: res.meta ?? { page: 1, limit: 20, total: 0, totalPages: 0 },
  };
}
