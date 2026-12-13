import { apiRequest } from "@/lib/api-client";
import type { FlashSaleRecord, PaginationMeta } from "@/types/api";

export async function fetchAdminFlashSales(params?: {
  page?: number;
  limit?: number;
  status?: "ALL" | "LIVE" | "SCHEDULED" | "ENDED" | "PAUSED";
  search?: string;
}): Promise<{ items: FlashSaleRecord[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.status) qs.set("status", params.status);
  if (params?.search) qs.set("search", params.search);

  const query = qs.toString();
  const res = await apiRequest<{ flashSales: FlashSaleRecord[] }>(
    `/flash-sales${query ? `?${query}` : ""}`,
  );
  return {
    items: res.data?.flashSales ?? [],
    meta: res.meta ?? { page: 1, limit: 20, total: 0, totalPages: 0 },
  };
}

export async function createAdminFlashSale(payload: {
  name: string;
  description?: string | null;
  bannerText?: string | null;
  startsAt: string;
  endsAt: string;
  isActive?: boolean;
  items: Array<{
    variantId: string;
    salePrice: number;
    maxQtyPerOrder?: number | null;
    stockCap?: number | null;
  }>;
}): Promise<FlashSaleRecord> {
  const res = await apiRequest<{ flashSale: FlashSaleRecord }>("/flash-sales", {
    method: "POST",
    body: payload,
  });
  return res.data!.flashSale;
}

export async function updateAdminFlashSale(
  id: string,
  payload: {
    name?: string;
    description?: string | null;
    bannerText?: string | null;
    startsAt?: string;
    endsAt?: string;
    isActive?: boolean;
    items?: Array<{
      variantId: string;
      salePrice: number;
      maxQtyPerOrder?: number | null;
      stockCap?: number | null;
    }>;
  },
): Promise<FlashSaleRecord> {
  const res = await apiRequest<{ flashSale: FlashSaleRecord }>(
    `/flash-sales/${id}`,
    {
      method: "PATCH",
      body: payload,
    },
  );
  return res.data!.flashSale;
}

export async function deleteAdminFlashSale(id: string): Promise<void> {
  await apiRequest(`/flash-sales/${id}`, { method: "DELETE" });
}
