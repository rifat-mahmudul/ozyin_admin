import { apiRequest } from "@/lib/api-client";
import type { BannerSlot, HeroBannerRecord } from "@/types/api";

export interface BannerMutationPayload {
  slot: BannerSlot;
  title?: string | null;
  imageUrl: string;
  imagePublicId?: string | null;
  productId: string;
  sortOrder?: number;
  isActive?: boolean;
}

export async function fetchAdminBanners(params?: {
  slot?: BannerSlot;
  isActive?: "true" | "false";
}): Promise<HeroBannerRecord[]> {
  const qs = new URLSearchParams();
  if (params?.slot) qs.set("slot", params.slot);
  if (params?.isActive) qs.set("isActive", params.isActive);
  const query = qs.toString();

  const res = await apiRequest<{ banners: HeroBannerRecord[] }>(
    `/banners${query ? `?${query}` : ""}`,
  );
  return res.data?.banners ?? [];
}

export async function createAdminBanner(
  payload: BannerMutationPayload,
): Promise<HeroBannerRecord> {
  const res = await apiRequest<{ banner: HeroBannerRecord }>("/banners", {
    method: "POST",
    body: payload,
  });
  return res.data!.banner;
}

export async function updateAdminBanner(
  id: string,
  payload: Partial<BannerMutationPayload>,
): Promise<HeroBannerRecord> {
  const res = await apiRequest<{ banner: HeroBannerRecord }>(`/banners/${id}`, {
    method: "PATCH",
    body: payload,
  });
  return res.data!.banner;
}

export async function deleteAdminBanner(id: string): Promise<void> {
  await apiRequest(`/banners/${id}`, { method: "DELETE" });
}
