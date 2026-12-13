import { apiFetchRaw, apiRequest, ApiClientError } from "@/lib/api-client";
import type {
  AdminUserDetail,
  AdminUserRecord,
  CustomerSegmentKey,
  CustomerSegmentsSummary,
  PaginationMeta,
  SegmentedCustomerRecord,
  UserRole,
  UserStatus,
} from "@/types/api";

export async function fetchAdminUsers(params?: {
  page?: number;
  limit?: number;
  role?: UserRole;
  status?: UserStatus;
  search?: string;
}): Promise<{ items: AdminUserRecord[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.role) qs.set("role", params.role);
  if (params?.status) qs.set("status", params.status);
  if (params?.search) qs.set("search", params.search);

  const query = qs.toString();
  const res = await apiRequest<{ users: AdminUserRecord[] }>(
    `/users${query ? `?${query}` : ""}`,
  );

  return {
    items: res.data?.users ?? [],
    meta: res.meta ?? { page: 1, limit: 20, total: 0, totalPages: 0 },
  };
}

export async function fetchAdminUserDetail(
  id: string,
): Promise<AdminUserDetail> {
  const res = await apiRequest<{ user: AdminUserDetail }>(`/users/${id}`);
  if (!res.data?.user) {
    throw new Error("User not found.");
  }
  return res.data.user;
}

export async function createStaffMember(payload: {
  name: string;
  email: string;
  phone: string;
  password: string;
  role: "MODERATOR" | "ADMIN";
}): Promise<AdminUserRecord> {
  const res = await apiRequest<{ user: AdminUserRecord }>("/users/staff", {
    method: "POST",
    body: payload,
  });
  return res.data!.user;
}

export async function updateAdminUserStatus(
  id: string,
  status: "ACTIVE" | "INACTIVE" | "BLOCKED",
): Promise<AdminUserRecord> {
  const res = await apiRequest<{ user: AdminUserRecord }>(
    `/users/${id}/status`,
    {
      method: "PATCH",
      body: { status },
    },
  );
  return res.data!.user;
}

export async function updateAdminUserRole(
  id: string,
  role: UserRole,
): Promise<AdminUserRecord> {
  const res = await apiRequest<{ user: AdminUserRecord }>(`/users/${id}/role`, {
    method: "PATCH",
    body: { role },
  });
  return res.data!.user;
}

export async function fetchCustomerSegments(params?: {
  segment?: "ALL" | CustomerSegmentKey;
  page?: number;
  limit?: number;
  search?: string;
}): Promise<{
  items: SegmentedCustomerRecord[];
  summary: CustomerSegmentsSummary;
  meta: PaginationMeta;
}> {
  const qs = new URLSearchParams();
  if (params?.segment) qs.set("segment", params.segment);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.search) qs.set("search", params.search);

  const query = qs.toString();
  const res = await apiRequest<{
    customers: SegmentedCustomerRecord[];
    summary: CustomerSegmentsSummary;
  }>(`/users/segments${query ? `?${query}` : ""}`);

  return {
    items: res.data?.customers ?? [],
    summary: res.data?.summary ?? {
      ALL: 0,
      VIP: 0,
      LOYAL: 0,
      NEW: 0,
      AT_RISK: 0,
    },
    meta: res.meta ?? { page: 1, limit: 20, total: 0, totalPages: 0 },
  };
}

export async function downloadCustomerSegmentsCsv(params?: {
  segment?: "ALL" | CustomerSegmentKey;
  search?: string;
}): Promise<void> {
  const qs = new URLSearchParams();
  if (params?.segment) qs.set("segment", params.segment);
  if (params?.search) qs.set("search", params.search);

  const path = `/users/segments/export${qs.toString() ? `?${qs.toString()}` : ""}`;
  const res = await apiFetchRaw(path);
  if (!res.ok) {
    throw new ApiClientError(
      res.status,
      "Only admins can export customer audience CSV files.",
    );
  }

  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = `OZYIN-audience-${(params?.segment ?? "ALL").toLowerCase()}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
}
