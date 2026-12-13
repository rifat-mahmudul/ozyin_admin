import {
  apiFetchRaw,
  ApiClientError,
  apiRequest,
} from "@/lib/api-client";
import type {
  AdminOrderRecord,
  DeliveryZone,
  OrderStatus,
  PaginationMeta,
  PaymentMethod,
  PaymentStatus,
} from "@/types/api";

export async function fetchAdminOrders(params?: {
  page?: number;
  limit?: number;
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
  paymentMethod?: PaymentMethod;
  deliveryZone?: DeliveryZone;
  search?: string;
}): Promise<{ items: AdminOrderRecord[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.status) qs.set("status", params.status);
  if (params?.paymentStatus) qs.set("paymentStatus", params.paymentStatus);
  if (params?.paymentMethod) qs.set("paymentMethod", params.paymentMethod);
  if (params?.deliveryZone) qs.set("deliveryZone", params.deliveryZone);
  if (params?.search) qs.set("search", params.search);

  const query = qs.toString();
  const res = await apiRequest<{ orders: AdminOrderRecord[] }>(
    `/orders/admin${query ? `?${query}` : ""}`,
  );

  return {
    items: res.data?.orders ?? [],
    meta: res.meta ?? { page: 1, limit: 20, total: 0, totalPages: 0 },
  };
}

export async function fetchAdminOrder(
  identifier: string,
): Promise<AdminOrderRecord> {
  const res = await apiRequest<{ order: AdminOrderRecord }>(
    `/orders/admin/${encodeURIComponent(identifier)}`,
  );
  if (!res.data?.order) {
    throw new Error("Order not found.");
  }
  return res.data.order;
}

export async function updateAdminOrderStatus(
  identifier: string,
  payload: {
    status: OrderStatus;
    note?: string;
    internalNote?: string;
    restockOnReturn?: boolean;
    courierLossAmount?: number;
  },
): Promise<AdminOrderRecord> {
  const res = await apiRequest<{ order: AdminOrderRecord }>(
    `/orders/admin/${encodeURIComponent(identifier)}/status`,
    {
      method: "PATCH",
      body: payload,
    },
  );
  return res.data!.order;
}

export async function updateAdminOrderNote(
  identifier: string,
  internalNote: string | null,
): Promise<AdminOrderRecord> {
  const res = await apiRequest<{ order: AdminOrderRecord }>(
    `/orders/admin/${encodeURIComponent(identifier)}/note`,
    {
      method: "PATCH",
      body: { internalNote },
    },
  );
  return res.data!.order;
}

export interface CreateManualOrderPayload {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryZone: DeliveryZone;
  shippingAddress: {
    division: string;
    district: string;
    upazila?: string;
    area?: string;
    street: string;
    postalCode?: string;
  };
  paymentMethod: PaymentMethod;
  markAsPaid?: boolean;
  customerTransactionRef?: string;
  freeDelivery?: boolean;
  discountAmount?: number;
  initialStatus?: "PENDING" | "CONFIRMED";
  internalNote?: string;
  items: Array<{ variantId: string; quantity: number }>;
}

export async function createAdminManualOrder(
  payload: CreateManualOrderPayload,
): Promise<AdminOrderRecord> {
  const res = await apiRequest<{ order: AdminOrderRecord }>("/orders/admin", {
    method: "POST",
    body: payload,
  });
  return res.data!.order;
}

export async function downloadAdminOrdersCsv(params?: {
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
  paymentMethod?: PaymentMethod;
  deliveryZone?: DeliveryZone;
  search?: string;
}): Promise<void> {
  const qs = new URLSearchParams();
  if (params?.status) qs.set("status", params.status);
  if (params?.paymentStatus) qs.set("paymentStatus", params.paymentStatus);
  if (params?.paymentMethod) qs.set("paymentMethod", params.paymentMethod);
  if (params?.deliveryZone) qs.set("deliveryZone", params.deliveryZone);
  if (params?.search) qs.set("search", params.search);

  const query = qs.toString();
  const res = await apiFetchRaw(
    `/orders/admin/export${query ? `?${query}` : ""}`,
  );

  if (!res.ok) {
    throw new ApiClientError(res.status, "Unable to export orders CSV.");
  }

  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = `OZYIN-orders-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

export async function bulkUpdateAdminOrderStatus(payload: {
  orderIds: string[];
  status:
    | "CONFIRMED"
    | "PROCESSING"
    | "PACKED"
    | "SHIPPED"
    | "DELIVERED"
    | "CANCELLED";
  note?: string;
}): Promise<{
  updatedCount: number;
  updatedIds: string[];
  failed: Array<{ id: string; reason: string }>;
}> {
  const res = await apiRequest<{
    updatedCount: number;
    updatedIds: string[];
    failed: Array<{ id: string; reason: string }>;
  }>("/orders/admin/bulk-status", {
    method: "PATCH",
    body: payload,
  });
  return (
    res.data ?? {
      updatedCount: 0,
      updatedIds: [],
      failed: [],
    }
  );
}
