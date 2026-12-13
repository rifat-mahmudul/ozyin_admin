import { apiRequest } from "@/lib/api-client";
import type { CouponRecord, DiscountType, PaginationMeta } from "@/types/api";

export async function fetchAdminCoupons(params?: {
  page?: number;
  limit?: number;
  isActive?: "true" | "false";
  search?: string;
}): Promise<{ items: CouponRecord[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.isActive) qs.set("isActive", params.isActive);
  if (params?.search) qs.set("search", params.search);

  const query = qs.toString();
  const res = await apiRequest<{ coupons: CouponRecord[] }>(
    `/coupons${query ? `?${query}` : ""}`,
  );

  return {
    items: res.data?.coupons ?? [],
    meta: res.meta ?? { page: 1, limit: 20, total: 0, totalPages: 0 },
  };
}

export interface UpsertCouponPayload {
  code: string;
  description?: string | null;
  discountType: DiscountType;
  discountValue: number;
  maxDiscountAmount?: number | null;
  minOrderAmount?: number | null;
  usageLimit?: number | null;
  perUserLimit?: number | null;
  startsAt?: string | null;
  expiresAt?: string | null;
  isActive?: boolean;
}

export async function createAdminCoupon(
  payload: UpsertCouponPayload,
): Promise<CouponRecord> {
  const res = await apiRequest<{ coupon: CouponRecord }>("/coupons", {
    method: "POST",
    body: payload,
  });
  return res.data!.coupon;
}

export async function updateAdminCoupon(
  id: string,
  payload: Partial<UpsertCouponPayload>,
): Promise<CouponRecord> {
  const res = await apiRequest<{ coupon: CouponRecord }>(`/coupons/${id}`, {
    method: "PATCH",
    body: payload,
  });
  return res.data!.coupon;
}

export async function deleteAdminCoupon(id: string): Promise<void> {
  await apiRequest(`/coupons/${id}`, { method: "DELETE" });
}
