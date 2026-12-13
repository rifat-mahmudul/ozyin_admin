import { apiRequest } from "@/lib/api-client";
import type {
  AbandonedCartRecord,
  AbandonedCartSummary,
  PaginationMeta,
} from "@/types/api";

export async function fetchAbandonedCarts(params?: {
  page?: number;
  limit?: number;
  source?: "ALL" | "CHECKOUT" | "CART";
  reminded?: "ALL" | "SENT" | "PENDING";
  minAgeMinutes?: number;
  search?: string;
}): Promise<{
  items: AbandonedCartRecord[];
  summary: AbandonedCartSummary;
  meta: PaginationMeta;
}> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.source) qs.set("source", params.source);
  if (params?.reminded) qs.set("reminded", params.reminded);
  if (params?.minAgeMinutes !== undefined)
    qs.set("minAgeMinutes", String(params.minAgeMinutes));
  if (params?.search) qs.set("search", params.search);

  const query = qs.toString();
  const res = await apiRequest<{
    abandonedCarts: AbandonedCartRecord[];
    summary: AbandonedCartSummary;
  }>(`/abandoned-carts${query ? `?${query}` : ""}`);

  return {
    items: res.data?.abandonedCarts ?? [],
    summary: res.data?.summary ?? {
      totalAbandoned: 0,
      recoverableAmount: "0.00",
      remindedCount: 0,
      unremindedCount: 0,
    },
    meta: res.meta ?? { page: 1, limit: 20, total: 0, totalPages: 0 },
  };
}

export async function sendAbandonedCartReminder(
  source: "CHECKOUT" | "CART",
  id: string,
  payload?: { couponCode?: string; customMessage?: string },
) {
  const res = await apiRequest<{
    reminder: {
      id: string;
      source: "CHECKOUT" | "CART";
      recoveryEmailSentAt: string | null;
      recoveryCouponCode: string | null;
      emailDelivered?: boolean;
    };
  }>(
    `/abandoned-carts/${encodeURIComponent(source)}/${encodeURIComponent(id)}/remind`,
    {
      method: "POST",
      body: payload ?? {},
    },
  );
  return res.data!.reminder;
}

export async function sendAbandonedCartWhatsApp(
  source: "CHECKOUT" | "CART",
  id: string,
  payload?: { couponCode?: string; customMessage?: string },
) {
  const res = await apiRequest<{
    whatsapp: {
      id: string;
      source: "CHECKOUT" | "CART";
      recoveryWhatsAppSentAt: string;
      recoveryCouponCode: string | null;
      whatsappUrl: string;
      message: string;
    };
  }>(
    `/abandoned-carts/${encodeURIComponent(source)}/${encodeURIComponent(id)}/whatsapp`,
    {
      method: "POST",
      body: payload ?? {},
    },
  );
  return res.data!.whatsapp;
}
