import { apiRequest } from "@/lib/api-client";
import type {
  PaginationMeta,
  ProductReviewRecord,
  ReviewStatus,
} from "@/types/api";

export async function fetchAdminReviews(params?: {
  page?: number;
  limit?: number;
  status?: ReviewStatus;
  rating?: number;
  search?: string;
}): Promise<{ items: ProductReviewRecord[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.status) qs.set("status", params.status);
  if (params?.rating) qs.set("rating", String(params.rating));
  if (params?.search) qs.set("search", params.search);

  const query = qs.toString();
  const res = await apiRequest<{ reviews: ProductReviewRecord[] }>(
    `/reviews/admin${query ? `?${query}` : ""}`,
  );

  return {
    items: res.data?.reviews ?? [],
    meta: res.meta ?? { page: 1, limit: 20, total: 0, totalPages: 0 },
  };
}

export async function moderateAdminReview(
  id: string,
  payload: { status?: ReviewStatus; adminReply?: string | null },
): Promise<ProductReviewRecord> {
  const res = await apiRequest<{ review: ProductReviewRecord }>(
    `/reviews/admin/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: payload,
    },
  );
  return res.data!.review;
}

export async function deleteAdminReview(id: string): Promise<void> {
  await apiRequest(`/reviews/admin/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
