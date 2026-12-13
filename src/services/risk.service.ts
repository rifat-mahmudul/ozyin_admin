import { apiRequest } from "@/lib/api-client";
import type {
  BlockedPhoneRecord,
  PaginationMeta,
  PhoneBlockMode,
} from "@/types/api";

export async function fetchBlockedPhones(params?: {
  page?: number;
  limit?: number;
  mode?: PhoneBlockMode;
  search?: string;
}): Promise<{ items: BlockedPhoneRecord[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.mode) qs.set("mode", params.mode);
  if (params?.search) qs.set("search", params.search);

  const query = qs.toString();
  const res = await apiRequest<{ blockedPhones: BlockedPhoneRecord[] }>(
    `/risk/blocked-phones${query ? `?${query}` : ""}`,
  );

  return {
    items: res.data?.blockedPhones ?? [],
    meta: res.meta ?? { page: 1, limit: 20, total: 0, totalPages: 0 },
  };
}

export async function upsertBlockedPhone(payload: {
  phone: string;
  mode: PhoneBlockMode;
  reason: string;
}): Promise<BlockedPhoneRecord> {
  const res = await apiRequest<{ blockedPhone: BlockedPhoneRecord }>(
    "/risk/blocked-phones",
    {
      method: "POST",
      body: payload,
    },
  );
  return res.data!.blockedPhone;
}

export async function deleteBlockedPhone(id: string): Promise<void> {
  await apiRequest(`/risk/blocked-phones/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
