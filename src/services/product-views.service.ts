import { apiRequest } from "@/lib/api-client";
import type {
  MerchandisingInsightRecord,
  PaginationMeta,
  ProductViewLeadRecord,
  ProductViewsSummary,
} from "@/types/api";

export async function fetchAdminProductViews(params?: {
  page?: number;
  limit?: number;
  productId?: string;
  search?: string;
  purchaseStatus?: "ALL" | "NOT_PURCHASED" | "PURCHASED";
  marketingStatus?: "ALL" | "SENT" | "PENDING";
  minViews?: number;
}): Promise<{
  items: ProductViewLeadRecord[];
  meta: PaginationMeta;
  summary: ProductViewsSummary;
}> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.productId) qs.set("productId", params.productId);
  if (params?.search) qs.set("search", params.search);
  if (params?.purchaseStatus) qs.set("purchaseStatus", params.purchaseStatus);
  if (params?.marketingStatus) qs.set("marketingStatus", params.marketingStatus);
  if (params?.minViews) qs.set("minViews", String(params.minViews));

  const query = qs.toString();
  const res = await apiRequest<{
    views: ProductViewLeadRecord[];
    summary: ProductViewsSummary;
  }>(`/product-views${query ? `?${query}` : ""}`);

  return {
    items: res.data?.views ?? [],
    summary: res.data?.summary ?? {
      totalTrackedLeads: 0,
      hotUnpurchasedLeads: 0,
      repeatHighIntentLeads: 0,
      marketingSentCount: 0,
      totalViewsCount: 0,
    },
    meta: res.meta ?? {
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 1,
    },
  };
}

export async function sendProductViewMarketing(
  viewId: string,
  payload: {
    channel: "EMAIL" | "SMS" | "BOTH";
    couponCode?: string;
    customMessage?: string;
  },
): Promise<{
  id: string;
  channel: "EMAIL" | "SMS" | "BOTH";
  emailDelivered: boolean;
  smsDelivered: boolean;
  whatsappUrl: string | null;
  lastMarketingSentAt: string;
  lastMarketingChannel: string;
  lastMarketingCouponCode: string | null;
}> {
  const res = await apiRequest<{
    outreach: {
      id: string;
      channel: "EMAIL" | "SMS" | "BOTH";
      emailDelivered: boolean;
      smsDelivered: boolean;
      whatsappUrl: string | null;
      lastMarketingSentAt: string;
      lastMarketingChannel: string;
      lastMarketingCouponCode: string | null;
    };
  }>(`/product-views/${viewId}/marketing`, {
    method: "POST",
    body: payload,
  });
  return res.data!.outreach;
}

export async function fetchMerchandisingInsights(
  limit = 25,
): Promise<MerchandisingInsightRecord[]> {
  const res = await apiRequest<{ insights: MerchandisingInsightRecord[] }>(
    `/products/admin/merchandising-insights?limit=${limit}`,
  );
  return res.data?.insights ?? [];
}
