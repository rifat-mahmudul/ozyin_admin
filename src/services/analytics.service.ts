import { apiRequest } from "@/lib/api-client";
import type {
  AnalyticsOverview,
  FinancialAnalyticsResponse,
  GrowthAnalyticsResponse,
} from "@/types/api";

export async function fetchAnalyticsOverview(): Promise<AnalyticsOverview> {
  const res = await apiRequest<{ overview: AnalyticsOverview }>(
    "/analytics/overview",
  );
  if (!res.data?.overview) {
    throw new Error("Unable to fetch analytics overview.");
  }
  return res.data.overview;
}

export async function fetchFinancialAnalytics(
  range: "7d" | "30d" | "90d" | "all" = "30d",
): Promise<FinancialAnalyticsResponse> {
  const res = await apiRequest<{ financial: FinancialAnalyticsResponse }>(
    `/analytics/financial?range=${range}`,
  );
  if (!res.data?.financial) {
    throw new Error("Unable to fetch financial analytics.");
  }
  return res.data.financial;
}

export async function fetchGrowthAnalytics(
  range: "7d" | "30d" | "90d" | "all" = "30d",
): Promise<GrowthAnalyticsResponse> {
  const res = await apiRequest<{ growth: GrowthAnalyticsResponse }>(
    `/analytics/growth?range=${range}`,
  );
  if (!res.data?.growth) {
    throw new Error("Unable to fetch growth analytics.");
  }
  return res.data.growth;
}
