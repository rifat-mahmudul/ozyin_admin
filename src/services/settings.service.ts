import { apiRequest } from "@/lib/api-client";
import type { StoreSettingsRecord } from "@/types/api";

export async function fetchAdminStoreSettings(): Promise<StoreSettingsRecord> {
  const res = await apiRequest<{ settings: StoreSettingsRecord }>(
    "/settings/admin",
  );
  if (!res.data?.settings) {
    throw new Error("Unable to load store settings.");
  }
  return res.data.settings;
}

export async function updateAdminStoreSettings(payload: {
  storeName?: string;
  currency?: string;
  insideDhakaDeliveryCharge?: number;
  outsideDhakaDeliveryCharge?: number;
  codEnabled?: boolean;
  advancePaymentEnabled?: boolean;
  requireAdvanceDeliveryCharge?: boolean;
  bkashNumber?: string | null;
  nagadNumber?: string | null;
  manualPaymentInstructions?: string | null;
  freeDeliveryThreshold?: number | null;
  metaPixelId?: string | null;
  ga4MeasurementId?: string | null;
  maxOrderQuantity?: number;
  maxCodOrderAmount?: number | null;
  checkoutOtpChannel?: "EMAIL" | "SMS";
  maxOtpResendsPerSession?: number;
  blockTorTraffic?: boolean;
}): Promise<StoreSettingsRecord> {
  const res = await apiRequest<{ settings: StoreSettingsRecord }>("/settings", {
    method: "PATCH",
    body: payload,
  });
  return res.data!.settings;
}

export async function sendTestSmsAdmin(payload: {
  phone: string;
  message?: string;
}): Promise<{ message: string }> {
  const res = await apiRequest("/settings/test-sms", {
    method: "POST",
    body: payload,
  });
  return { message: res.message || "Test SMS sent." };
}
