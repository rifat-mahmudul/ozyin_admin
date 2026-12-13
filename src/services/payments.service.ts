import { apiRequest } from "@/lib/api-client";
import type {
  AdminPaymentRecord,
  PaginationMeta,
  PaymentMethod,
  PaymentStatus,
} from "@/types/api";

export async function fetchAdminPayments(params?: {
  page?: number;
  limit?: number;
  status?: PaymentStatus;
  method?: PaymentMethod;
  search?: string;
}): Promise<{ items: AdminPaymentRecord[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.status) qs.set("status", params.status);
  if (params?.method) qs.set("method", params.method);
  if (params?.search) qs.set("search", params.search);

  const query = qs.toString();
  const res = await apiRequest<{ payments: AdminPaymentRecord[] }>(
    `/payments${query ? `?${query}` : ""}`,
  );

  return {
    items: res.data?.payments ?? [],
    meta: res.meta ?? { page: 1, limit: 20, total: 0, totalPages: 0 },
  };
}

export async function verifyAdminPayment(
  paymentId: string,
  payload: {
    status: "PENDING" | "PAID" | "FAILED" | "PARTIALLY_REFUNDED" | "REFUNDED";
    gatewayTransactionId?: string | null;
    verificationNote?: string | null;
    autoConfirmOrder?: boolean;
  },
): Promise<AdminPaymentRecord> {
  const res = await apiRequest<{ payment: AdminPaymentRecord }>(
    `/payments/${paymentId}/verify`,
    {
      method: "PATCH",
      body: payload,
    },
  );
  return res.data!.payment;
}

export async function queryBkashPaymentAdmin(paymentId: string): Promise<{
  synced: boolean;
  orderNumber: string;
  paymentStatus: string;
  trxID?: string;
  gatewayStatus?: string;
}> {
  const res = await apiRequest<{
    synced: boolean;
    orderNumber: string;
    paymentStatus: string;
    trxID?: string;
    gatewayStatus?: string;
  }>(`/payments/${paymentId}/bkash-query`, {
    method: "POST",
  });
  return res.data!;
}
