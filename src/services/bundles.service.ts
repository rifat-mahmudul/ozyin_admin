import { apiRequest } from "@/lib/api-client";
import type {
  BundleDiscountType,
  BundleRecord,
  PaginationMeta,
} from "@/types/api";

export async function fetchAdminBundles(params?: {
  page?: number;
  limit?: number;
  isActive?: "true" | "false";
  search?: string;
}): Promise<{ items: BundleRecord[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.isActive) qs.set("isActive", params.isActive);
  if (params?.search) qs.set("search", params.search);

  const query = qs.toString();
  const res = await apiRequest<{ bundles: BundleRecord[] }>(
    `/bundles${query ? `?${query}` : ""}`,
  );
  return {
    items: res.data?.bundles ?? [],
    meta: res.meta ?? { page: 1, limit: 20, total: 0, totalPages: 0 },
  };
}

export async function createAdminBundle(payload: {
  name: string;
  description?: string | null;
  badgeText?: string | null;
  discountType: BundleDiscountType;
  discountValue: number;
  isActive?: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
  priority?: number;
  items: Array<{ variantId: string; quantity: number }>;
}): Promise<BundleRecord> {
  const res = await apiRequest<{ bundle: BundleRecord }>("/bundles", {
    method: "POST",
    body: payload,
  });
  return res.data!.bundle;
}

export async function updateAdminBundle(
  id: string,
  payload: {
    name?: string;
    description?: string | null;
    badgeText?: string | null;
    discountType?: BundleDiscountType;
    discountValue?: number;
    isActive?: boolean;
    startsAt?: string | null;
    endsAt?: string | null;
    priority?: number;
    items?: Array<{ variantId: string; quantity: number }>;
  },
): Promise<BundleRecord> {
  const res = await apiRequest<{ bundle: BundleRecord }>(`/bundles/${id}`, {
    method: "PATCH",
    body: payload,
  });
  return res.data!.bundle;
}

export async function deleteAdminBundle(id: string): Promise<void> {
  await apiRequest(`/bundles/${id}`, { method: "DELETE" });
}
