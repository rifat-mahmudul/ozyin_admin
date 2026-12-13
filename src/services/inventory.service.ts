import { apiRequest } from "@/lib/api-client";
import type {
  InventoryAlertsResponse,
  InventoryMovementRecord,
  InventoryMovementType,
  InventoryRecord,
  PaginationMeta,
} from "@/types/api";

export async function fetchInventory(params?: {
  page?: number;
  limit?: number;
  search?: string;
  lowStockOnly?: boolean;
  outOfStockOnly?: boolean;
}): Promise<{ items: InventoryRecord[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.search) qs.set("search", params.search);
  if (params?.lowStockOnly) qs.set("lowStockOnly", "true");
  if (params?.outOfStockOnly) qs.set("outOfStockOnly", "true");

  const query = qs.toString();
  const res = await apiRequest<{ inventories: InventoryRecord[] }>(
    `/inventory${query ? `?${query}` : ""}`,
  );

  return {
    items: res.data?.inventories ?? [],
    meta: res.meta ?? { page: 1, limit: 20, total: 0, totalPages: 0 },
  };
}

export async function fetchInventoryAlerts(): Promise<InventoryAlertsResponse> {
  const res = await apiRequest<InventoryAlertsResponse>("/inventory/alerts");
  if (!res.data) {
    throw new Error("Unable to fetch inventory alerts.");
  }
  return res.data;
}

export async function fetchInventoryMovements(params?: {
  page?: number;
  limit?: number;
  variantId?: string;
  type?: InventoryMovementType;
}): Promise<{ items: InventoryMovementRecord[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.variantId) qs.set("variantId", params.variantId);
  if (params?.type) qs.set("type", params.type);

  const query = qs.toString();
  const res = await apiRequest<{ movements: InventoryMovementRecord[] }>(
    `/inventory/movements${query ? `?${query}` : ""}`,
  );

  return {
    items: res.data?.movements ?? [],
    meta: res.meta ?? { page: 1, limit: 20, total: 0, totalPages: 0 },
  };
}

export async function adjustInventory(
  variantId: string,
  payload: {
    type: "RESTOCK" | "MANUAL_ADJUSTMENT" | "RETURN_RESTOCK";
    quantityDelta: number;
    reason: string;
  },
): Promise<{ inventory: InventoryRecord; movement: InventoryMovementRecord }> {
  const res = await apiRequest<{
    inventory: InventoryRecord;
    movement: InventoryMovementRecord;
  }>(`/inventory/${variantId}/adjust`, {
    method: "POST",
    body: payload,
  });
  return res.data!;
}

export async function updateInventorySettings(
  variantId: string,
  payload: {
    lowStockThreshold?: number;
    trackInventory?: boolean;
    allowBackorder?: boolean;
  },
): Promise<InventoryRecord> {
  const res = await apiRequest<{ inventory: InventoryRecord }>(
    `/inventory/${variantId}`,
    {
      method: "PATCH",
      body: payload,
    },
  );
  return res.data!.inventory;
}
