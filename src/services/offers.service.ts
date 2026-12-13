import { apiRequest } from "@/lib/api-client";
import type {
  OfferDiscountType,
  OfferRecord,
  PaginationMeta,
} from "@/types/api";

export async function fetchAdminOffers(params?: {
  page?: number;
  limit?: number;
  isActive?: "true" | "false";
  showPopup?: "true" | "false";
  search?: string;
}): Promise<{ items: OfferRecord[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.isActive) qs.set("isActive", params.isActive);
  if (params?.showPopup) qs.set("showPopup", params.showPopup);
  if (params?.search) qs.set("search", params.search);

  const query = qs.toString();
  const res = await apiRequest<{ offers: OfferRecord[] }>(
    `/offers${query ? `?${query}` : ""}`,
  );

  return {
    items: res.data?.offers ?? [],
    meta: res.meta ?? { page: 1, limit: 20, total: 0, totalPages: 0 },
  };
}

export interface UpsertOfferPayload {
  title: string;
  subtitle?: string | null;
  badgeText?: string | null;
  popupTitle?: string | null;
  popupDescription?: string | null;
  popupImage?: string | null;
  popupImagePublicId?: string | null;
  ctaText?: string | null;
  ctaUrl?: string | null;
  showPopup: boolean;
  firstOrderOnly: boolean;
  autoApply: boolean;
  discountType: OfferDiscountType;
  discountValue: number;
  maxDiscountAmount?: number | null;
  freeDelivery: boolean;
  minOrderAmount?: number | null;
  usageLimit?: number | null;
  priority: number;
  startsAt?: string | null;
  expiresAt?: string | null;
  isActive: boolean;
}

export async function createAdminOffer(
  payload: UpsertOfferPayload,
): Promise<OfferRecord> {
  const res = await apiRequest<{ offer: OfferRecord }>("/offers", {
    method: "POST",
    body: payload,
  });
  return res.data!.offer;
}

export async function updateAdminOffer(
  id: string,
  payload: Partial<UpsertOfferPayload>,
): Promise<OfferRecord> {
  const res = await apiRequest<{ offer: OfferRecord }>(`/offers/${id}`, {
    method: "PATCH",
    body: payload,
  });
  return res.data!.offer;
}

export async function deleteAdminOffer(id: string): Promise<void> {
  await apiRequest(`/offers/${id}`, { method: "DELETE" });
}
