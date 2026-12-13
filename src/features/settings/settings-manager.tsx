"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Camera,
  CheckCircle2,
  KeyRound,
  Laptop,
  Lock,
  LogOut,
  Save,
  ServerCog,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Truck,
  User as UserIcon,
  Wallet,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { SettingsPageSkeleton } from "@/components/ui/skeleton";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { ApiClientError } from "@/lib/api-client";
import { getInitials } from "@/lib/utils";
import {
  changePasswordRequest,
  fetchCurrentUser,
  listActiveSessions,
  logoutAllSessionsRequest,
  revokeActiveSession,
  updateProfileRequest,
  uploadAvatarRequest,
} from "@/services/auth.service";
import {
  fetchAdminStoreSettings,
  sendTestSmsAdmin,
  updateAdminStoreSettings,
} from "@/services/settings.service";
import type { StoreSettingsRecord, UserProfile } from "@/types/api";

function SettingsForm({ initial }: { initial: StoreSettingsRecord }) {
  const queryClient = useQueryClient();

  const [storeName, setStoreName] = useState(initial.storeName);
  const [currency, setCurrency] = useState(initial.currency);
  const [insideDhaka, setInsideDhaka] = useState(
    initial.insideDhakaDeliveryCharge,
  );
  const [outsideDhaka, setOutsideDhaka] = useState(
    initial.outsideDhakaDeliveryCharge,
  );
  const [freeDeliveryThreshold, setFreeDeliveryThreshold] = useState(
    initial.freeDeliveryThreshold ?? "",
  );
  const [codEnabled, setCodEnabled] = useState(initial.codEnabled);
  const [advancePaymentEnabled, setAdvancePaymentEnabled] = useState(
    initial.advancePaymentEnabled,
  );
  const [requireAdvanceDeliveryCharge, setRequireAdvanceDeliveryCharge] =
    useState(initial.requireAdvanceDeliveryCharge);
  const [bkashNumber, setBkashNumber] = useState(initial.bkashNumber ?? "");
  const [nagadNumber, setNagadNumber] = useState(initial.nagadNumber ?? "");
  const [manualInstructions, setManualInstructions] = useState(
    initial.manualPaymentInstructions ?? "",
  );
  const [metaPixelId, setMetaPixelId] = useState(initial.metaPixelId ?? "");
  const [ga4MeasurementId, setGa4MeasurementId] = useState(
    initial.ga4MeasurementId ?? "",
  );
  const [maxOrderQuantity, setMaxOrderQuantity] = useState(
    String(initial.maxOrderQuantity ?? 10),
  );
  const [maxCodOrderAmount, setMaxCodOrderAmount] = useState(
    initial.maxCodOrderAmount ?? "",
  );
  const [checkoutOtpChannel, setCheckoutOtpChannel] = useState<
    "EMAIL" | "SMS"
  >(initial.checkoutOtpChannel ?? "EMAIL");
  const [maxOtpResendsPerSession, setMaxOtpResendsPerSession] = useState(
    String(initial.maxOtpResendsPerSession ?? 3),
  );
  const [blockTorTraffic, setBlockTorTraffic] = useState(
    initial.blockTorTraffic ?? true,
  );

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [testSmsPhone, setTestSmsPhone] = useState("");
  const [testingSms, setTestingSms] = useState(false);
  const [testSmsNotice, setTestSmsNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleTestSms = async () => {
    if (!testSmsPhone.trim()) return;
    setTestingSms(true);
    setTestSmsNotice(null);
    try {
      const res = await sendTestSmsAdmin({ phone: testSmsPhone.trim() });
      setTestSmsNotice({ type: "success", text: res.message });
    } catch (err) {
      setTestSmsNotice({
        type: "error",
        text:
          err instanceof ApiClientError
            ? err.message
            : "Unable to send test SMS.",
      });
    } finally {
      setTestingSms(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      await updateAdminStoreSettings({
        storeName: storeName.trim(),
        currency: currency.trim().toUpperCase(),
        insideDhakaDeliveryCharge: Number(insideDhaka),
        outsideDhakaDeliveryCharge: Number(outsideDhaka),
        freeDeliveryThreshold: freeDeliveryThreshold.trim()
          ? Number(freeDeliveryThreshold)
          : null,
        codEnabled,
        advancePaymentEnabled,
        requireAdvanceDeliveryCharge,
        bkashNumber: bkashNumber.trim() || null,
        nagadNumber: nagadNumber.trim() || null,
        manualPaymentInstructions: manualInstructions.trim() || null,
        metaPixelId: metaPixelId.trim() || null,
        ga4MeasurementId: ga4MeasurementId.trim() || null,
        maxOrderQuantity: Math.max(1, Number(maxOrderQuantity) || 10),
        maxCodOrderAmount: maxCodOrderAmount.trim()
          ? Number(maxCodOrderAmount)
          : null,
        checkoutOtpChannel,
        maxOtpResendsPerSession: Math.max(
          0,
          Number(maxOtpResendsPerSession) || 0,
        ),
        blockTorTraffic,
      });

      await queryClient.invalidateQueries({ queryKey: ["admin-settings"] });
      setFeedback({
        type: "success",
        text: "Store configuration saved successfully.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof ApiClientError
            ? err.message
            : "Unable to update store settings.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        {/* General & Delivery Zones */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Truck className="h-4 w-4 text-brand" />
              <span>Storefront & Delivery Zones</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="storeName">Store Name</Label>
                <Input
                  id="storeName"
                  required
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="currency">Currency</Label>
                <Input
                  id="currency"
                  required
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="insideDhaka">Inside Dhaka Charge (BDT)</Label>
                <Input
                  id="insideDhaka"
                  type="number"
                  step="0.01"
                  min={0}
                  required
                  value={insideDhaka}
                  onChange={(e) => setInsideDhaka(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="outsideDhaka">Outside Dhaka Charge (BDT)</Label>
                <Input
                  id="outsideDhaka"
                  type="number"
                  step="0.01"
                  min={0}
                  required
                  value={outsideDhaka}
                  onChange={(e) => setOutsideDhaka(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="freeDeliveryThreshold">
                Auto Free Delivery Threshold (BDT, Optional)
              </Label>
              <Input
                id="freeDeliveryThreshold"
                type="number"
                step="0.01"
                min={0}
                value={freeDeliveryThreshold}
                onChange={(e) => setFreeDeliveryThreshold(e.target.value)}
                placeholder="e.g. 2500 (Leave blank to disable automatic free delivery threshold)"
              />
              <p className="text-xs text-muted-foreground">
                Orders at or above this subtotal unlock free shipping automatically and trigger progress-bar upsell nudges in cart.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Payment Methods & Wallets */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-brand" />
              <span>Checkout & Manual Wallets</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2.5 rounded-xl border border-border bg-surface-muted/50 p-3.5 text-sm">
              <label className="flex items-center justify-between gap-3">
                <span>Enable Cash on Delivery (COD)</span>
                <input
                  type="checkbox"
                  checked={codEnabled}
                  onChange={(e) => setCodEnabled(e.target.checked)}
                  className="h-4 w-4"
                />
              </label>

              <label className="flex items-center justify-between gap-3">
                <span>Enable Advance Payment (bKash / Nagad)</span>
                <input
                  type="checkbox"
                  checked={advancePaymentEnabled}
                  onChange={(e) => setAdvancePaymentEnabled(e.target.checked)}
                  className="h-4 w-4"
                />
              </label>

              <label className="flex items-center justify-between gap-3">
                <span>Require Advance Delivery Charge for COD</span>
                <input
                  type="checkbox"
                  checked={requireAdvanceDeliveryCharge}
                  onChange={(e) =>
                    setRequireAdvanceDeliveryCharge(e.target.checked)
                  }
                  className="h-4 w-4"
                />
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="bkashNumber">bKash Merchant / Personal</Label>
                <Input
                  id="bkashNumber"
                  value={bkashNumber}
                  onChange={(e) => setBkashNumber(e.target.value)}
                  placeholder="01XXXXXXXXX"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="nagadNumber">Nagad Merchant / Personal</Label>
                <Input
                  id="nagadNumber"
                  value={nagadNumber}
                  onChange={(e) => setNagadNumber(e.target.value)}
                  placeholder="01XXXXXXXXX"
                />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Anti-Fake Order Shield & OTP Security */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-brand" />
            <span>Anti-Fake Order Shield &amp; Checkout OTP Security</span>
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={initial.smsGatewayConfigured ? "success" : "warning"}
            >
              {initial.smsGatewayConfigured
                ? `SMS Gateway Ready (${initial.smsProvider})`
                : "SMS Gateway Not Configured (.env)"}
            </Badge>
              <Badge variant={blockTorTraffic ? "default" : "neutral"}>
                Tor Nodes Loaded: {initial.torStatus?.loadedExitNodes ?? 0}
              </Badge>
              <Badge
                variant={initial.bkashGatewayConfigured ? "success" : "warning"}
              >
                {initial.bkashGatewayConfigured
                  ? `bKash Gateway (${initial.bkashSandbox ? "Sandbox" : "Live"})`
                  : "bKash Gateway Not Configured (.env)"}
              </Badge>
            </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="maxOrderQuantity">Max Units Per Order</Label>
              <Input
                id="maxOrderQuantity"
                type="number"
                min={1}
                max={1000}
                required
                value={maxOrderQuantity}
                onChange={(e) => setMaxOrderQuantity(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Default: 10 units total per order.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="maxCodOrderAmount">
                Max COD Amount (BDT, Optional)
              </Label>
              <Input
                id="maxCodOrderAmount"
                type="number"
                step="0.01"
                min={0}
                value={maxCodOrderAmount}
                onChange={(e) => setMaxCodOrderAmount(e.target.value)}
                placeholder="e.g. 25000 (blank = unlimited)"
              />
              <p className="text-xs text-muted-foreground">
                Orders above this force bKash/Nagad advance pay.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="checkoutOtpChannel">
                Checkout OTP Channel
              </Label>
              <Select
                id="checkoutOtpChannel"
                value={checkoutOtpChannel}
                onChange={(e) =>
                  setCheckoutOtpChannel(e.target.value as "EMAIL" | "SMS")
                }
              >
                <option value="EMAIL">Email OTP Verification</option>
                <option value="SMS">SMS OTP (Mandatory Mobile Verify)</option>
              </Select>
              {checkoutOtpChannel === "SMS" && !initial.smsGatewayConfigured && (
                <p className="text-[11px] font-medium text-amber-700">
                  Add SMS_OTP_ENABLED=true &amp; gateway API key in backend .env to send live SMS.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="maxOtpResendsPerSession">
                Max OTP Resends / Session
              </Label>
              <Input
                id="maxOtpResendsPerSession"
                type="number"
                min={0}
                max={20}
                required
                value={maxOtpResendsPerSession}
                onChange={(e) => setMaxOtpResendsPerSession(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Plus strict 60s cooldown &amp; 5/hr per-IP limit.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-surface-muted/50 p-3.5 text-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium text-foreground">
                  Test Live SMS Gateway
                </p>
                <p className="text-xs text-muted-foreground">
                  Send a test SMS to verify your {initial.smsProvider?.toUpperCase() ?? "BD SMS"} API key &amp; Sender ID.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  type="tel"
                  value={testSmsPhone}
                  onChange={(e) => setTestSmsPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="h-9 w-44 font-mono text-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={
                    testingSms ||
                    !testSmsPhone.trim() ||
                    !initial.smsGatewayConfigured
                  }
                  onClick={() => void handleTestSms()}
                >
                  {testingSms ? "Sending..." : "Send Test SMS"}
                </Button>
              </div>
            </div>
            {testSmsNotice && (
              <p
                className={`mt-2 text-xs font-medium ${
                  testSmsNotice.type === "success"
                    ? "text-emerald-700"
                    : "text-red-600"
                }`}
              >
                {testSmsNotice.text}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-border bg-surface-muted/50 p-3.5 text-sm">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <p className="font-medium text-foreground">
                  Block Tor Browser &amp; Anonymous Exit Nodes (Checkout &amp; Auth)
                </p>
                <p className="text-xs text-muted-foreground">
                  Rejects requests with Cloudflare Tor header (CF-IPCountry: T1) or synced official Tor exit node IPs on login and checkout endpoints.
                </p>
              </div>
              <input
                type="checkbox"
                checked={blockTorTraffic}
                onChange={(e) => setBlockTorTraffic(e.target.checked)}
                className="h-4 w-4 shrink-0 accent-brand"
              />
            </label>
          </div>
        </CardContent>
      </Card>

      {/* Marketing Tracking & Instructions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-4 w-4 text-brand" />
            <span>Marketing Tracking (Meta Pixel & Google Analytics)</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="metaPixelId">Meta Pixel ID</Label>
            <Input
              id="metaPixelId"
              value={metaPixelId}
              onChange={(e) => setMetaPixelId(e.target.value)}
              placeholder="e.g. 123456789012345"
            />
            <p className="text-xs text-muted-foreground">
              Used by customer storefront for PageView, AddToCart & Purchase tracking.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ga4MeasurementId">GA4 Measurement ID</Label>
            <Input
              id="ga4MeasurementId"
              value={ga4MeasurementId}
              onChange={(e) => setGa4MeasurementId(e.target.value)}
              placeholder="e.g. G-XXXXXXXXXX"
            />
            <p className="text-xs text-muted-foreground">
              Google Analytics 4 property measurement ID for funnel insights.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Protected .env & System Integration Vault */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <ServerCog className="h-4 w-4 text-brand" />
              <span>Protected Server Environment (.env Vault)</span>
            </span>
            <Badge variant="neutral" className="gap-1">
              <Lock className="h-3 w-3" />
              <span>Read-Only Security Policy</span>
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-3.5 text-xs leading-relaxed text-amber-950">
            <strong>Security Guardrail:</strong> Sensitive infrastructure credentials (
            <code className="font-mono">DATABASE_URL</code>,{" "}
            <code className="font-mono">JWT_ACCESS_SECRET</code>,{" "}
            <code className="font-mono">OTP_SECRET</code>,{" "}
            <code className="font-mono">SMTP_PASS</code>,{" "}
            <code className="font-mono">SMS_API_KEY</code>,{" "}
            <code className="font-mono">CLOUDINARY_API_SECRET</code>) are intentionally locked inside your server{" "}
            <code className="font-mono">.env</code> file and are never readable or editable over HTTP/Database to prevent privilege-escalation or secret leakage.
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                name: "Runtime Mode & Auth Secrets",
                detail: `Environment: ${(initial.nodeEnv ?? "development").toUpperCase()} · JWT + HMAC OTP locked`,
                active: true,
                activeLabel: "Protected",
              },
              {
                name: "SMTP Email & OTP Relay",
                detail: initial.emailOtpEnabled
                  ? "EMAIL_OTP_ENABLED is active"
                  : "Email OTP flag disabled in .env",
                active: Boolean(initial.smtpConfigured),
                activeLabel: "Configured",
                inactiveLabel: "Mock / Missing",
              },
              {
                name: "SMS Gateway Integration",
                detail: initial.smsProvider
                  ? `Provider: ${initial.smsProvider.toUpperCase()}${initial.smsOrderUpdatesEnabled ? " · Order SMS On" : ""}`
                  : "Set SMS_OTP_ENABLED & SMS_API_KEY in .env",
                active: Boolean(initial.smsGatewayConfigured),
                activeLabel: "Connected",
                inactiveLabel: "Not Configured",
              },
              {
                name: "bKash Online Payment Gateway",
                detail: initial.bkashGatewayConfigured
                  ? `Tokenized Checkout (${initial.bkashSandbox ? "Sandbox Mode" : "Live Production"})`
                  : "Set BKASH_ENABLED=true & credentials in .env",
                active: Boolean(initial.bkashGatewayConfigured),
                activeLabel: initial.bkashSandbox ? "Sandbox Ready" : "Live Ready",
                inactiveLabel: "Not Configured",
              },
              {
                name: "Cloudinary Media CDN",
                detail: "Product photo upload & transform credentials",
                active: Boolean(initial.cloudinaryConfigured),
                activeLabel: "Configured",
                inactiveLabel: "URL Mode / Unset",
              },
              {
                name: "Tor Exit Node Blocker",
                detail: initial.torStatus
                  ? `${initial.torStatus.loadedExitNodes.toLocaleString()} official exit IPs synced`
                  : "Sync status unavailable",
                active: Boolean(initial.torStatus?.syncEnabled),
                activeLabel: "Sync Enabled",
                inactiveLabel: "Header Check Only",
              },
              {
                name: "Database & Prisma Pool",
                detail: "PostgreSQL TLS/connection string server-bound",
                active: true,
                activeLabel: "Locked in .env",
              },
              {
                name: "Redis & Fast Response Cache",
                detail: initial.cacheStatus?.redisConnected
                  ? `Redis connected · ${initial.cacheStatus.memoryKeys} local fallback keys`
                  : `In-memory fast cache active (${initial.cacheStatus?.memoryKeys ?? 0} keys) · Set REDIS_URL in .env for Redis`,
                active: Boolean(initial.cacheStatus?.redisConnected),
                activeLabel: "Redis Connected",
                inactiveLabel: "In-Memory Cache",
              },
            ].map((item) => (
              <div
                key={item.name}
                className="flex items-start justify-between gap-3 rounded-xl border border-border bg-surface-muted/40 p-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground">
                    {item.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {item.detail}
                  </p>
                </div>
                <Badge
                  variant={item.active ? "success" : "warning"}
                  className="shrink-0"
                >
                  {item.active
                    ? item.activeLabel
                    : (item.inactiveLabel ?? "Unset")}
                </Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Instructions & Save */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-4 w-4 text-brand" />
            <span>Manual Payment Instructions</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <RichTextEditor
            value={manualInstructions}
            onChange={setManualInstructions}
            placeholder="Instructions shown to customers at checkout (e.g., Send Money to bKash Personal & submit the 10-character TrxID)."
          />

          <div className="sticky bottom-4 z-20 flex flex-col gap-3 rounded-2xl border border-border bg-surface/95 p-4 shadow-[0_12px_32px_-8px_rgba(12,14,20,0.16)] backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
            <div>
              {feedback ? (
                <p
                  className={
                    feedback.type === "success"
                      ? "text-sm font-medium text-emerald-700"
                      : "text-sm font-medium text-red-600"
                  }
                >
                  {feedback.text}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Changes apply immediately to checkout, COD guards, and storefront delivery rules.
                </p>
              )}
            </div>

            <Button
              type="submit"
              loading={saving}
              loadingText="Saving Changes..."
            >
              <Save className="h-4 w-4" />
              <span>Save Store Settings</span>
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}

function summarizeUserAgent(ua: string | null): string {
  if (!ua) return "Unknown Browser";
  const browser = ua.includes("Edg/")
    ? "Microsoft Edge"
    : ua.includes("Chrome/")
      ? "Chrome"
      : ua.includes("Firefox/")
        ? "Firefox"
        : ua.includes("Safari/")
          ? "Safari"
          : "API Client";
  const os = ua.includes("Windows")
    ? "Windows"
    : ua.includes("Mac OS")
      ? "macOS"
      : ua.includes("Linux")
        ? "Linux"
        : ua.includes("Android")
          ? "Android"
          : ua.includes("iPhone") || ua.includes("iPad")
            ? "iOS"
            : "Device";
  return `${browser} · ${os}`;
}

function AuthSecurityCard({
  initial,
  userEmail,
}: {
  initial: StoreSettingsRecord;
  userEmail?: string;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [confirmRevokeAll, setConfirmRevokeAll] = useState(false);
  const [revokingAll, setRevokingAll] = useState(false);
  const [revokingFamilyId, setRevokingFamilyId] = useState<string | null>(null);
  const [authFeedback, setAuthFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const sessionsQuery = useQuery({
    queryKey: ["auth", "sessions"],
    queryFn: listActiveSessions,
    staleTime: 30_000,
  });

  const accessMinutes = Math.max(
    1,
    Math.round((initial.authPolicy?.accessTokenTtlSeconds ?? 900) / 60),
  );
  const refreshDays = Math.max(
    1,
    Math.round((initial.authPolicy?.refreshTokenTtlSeconds ?? 604800) / 86400),
  );

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthFeedback(null);

    if (newPassword.length < 8) {
      setAuthFeedback({
        type: "error",
        text: "New password must be at least 8 characters long.",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setAuthFeedback({
        type: "error",
        text: "New password and confirmation do not match.",
      });
      return;
    }

    setChangingPassword(true);
    try {
      await changePasswordRequest({ currentPassword, newPassword });
      queryClient.clear();
      router.replace(
        userEmail
          ? `/login?email=${encodeURIComponent(userEmail)}`
          : "/login",
      );
    } catch (err) {
      setAuthFeedback({
        type: "error",
        text:
          err instanceof ApiClientError
            ? err.message
            : "Unable to update password.",
      });
    } finally {
      setChangingPassword(false);
    }
  };

  const handleRevokeSession = async (familyId: string) => {
    setRevokingFamilyId(familyId);
    setAuthFeedback(null);
    try {
      const res = await revokeActiveSession(familyId);
      if (res.isCurrentRevoked) {
        queryClient.clear();
        router.replace("/login");
        return;
      }
      await sessionsQuery.refetch();
      setAuthFeedback({
        type: "success",
        text: "Selected device session revoked.",
      });
    } catch (err) {
      setAuthFeedback({
        type: "error",
        text:
          err instanceof ApiClientError
            ? err.message
            : "Unable to revoke session.",
      });
    } finally {
      setRevokingFamilyId(null);
    }
  };

  const handleRevokeAll = async () => {
    setRevokingAll(true);
    try {
      await logoutAllSessionsRequest();
      queryClient.clear();
      router.replace("/login");
    } catch (err) {
      setConfirmRevokeAll(false);
      setAuthFeedback({
        type: "error",
        text:
          err instanceof ApiClientError
            ? err.message
            : "Unable to revoke active sessions.",
      });
    } finally {
      setRevokingAll(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-brand" />
          <span>Authentication, Password &amp; Session Security</span>
        </CardTitle>
        <Badge variant="success">HttpOnly + CSRF Active</Badge>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Token & OTP Policy Tiles */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-surface-muted/40 p-3.5">
            <p className="text-[11px] font-medium text-muted-foreground">
              Access Token Lifetime
            </p>
            <p className="mt-1 font-mono text-sm font-bold text-foreground">
              {accessMinutes} mins
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Short-lived signed JWT
            </p>
          </div>

          <div className="rounded-xl border border-border bg-surface-muted/40 p-3.5">
            <p className="text-[11px] font-medium text-muted-foreground">
              Refresh Rotation Window
            </p>
            <p className="mt-1 font-mono text-sm font-bold text-foreground">
              {refreshDays} days
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Reuse detection &amp; family revoke
            </p>
          </div>

          <div className="rounded-xl border border-border bg-surface-muted/40 p-3.5">
            <p className="text-[11px] font-medium text-muted-foreground">
              OTP Expiry &amp; Lockout
            </p>
            <p className="mt-1 font-mono text-sm font-bold text-foreground">
              {initial.authPolicy?.otpExpiryMinutes ?? 10}m ·{" "}
              {initial.authPolicy?.otpMaxAttempts ?? 5} tries
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              HMAC-hashed OTP verification
            </p>
          </div>

          <div className="rounded-xl border border-border bg-surface-muted/40 p-3.5">
            <p className="text-[11px] font-medium text-muted-foreground">
              Auth Rate Limiting
            </p>
            <p className="mt-1 font-mono text-sm font-bold text-emerald-700">
              Enforced
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Brute-force &amp; Tor node protection
            </p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Change Password Form */}
          <form
            onSubmit={handlePasswordChange}
            className="space-y-4 rounded-2xl border border-border/80 bg-surface-subtle/50 p-5 lg:col-span-7"
          >
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-brand" />
              <h3 className="text-sm font-semibold text-foreground">
                Change Administrator Password
              </h3>
            </div>

            {authFeedback && (
              <div
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                  authFeedback.type === "success"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                {authFeedback.type === "success" && (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                )}
                <span>{authFeedback.text}</span>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="currentPassword">Current Password</Label>
                <Input
                  id="currentPassword"
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="newPassword">New Password</Label>
                <Input
                  id="newPassword"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 8 chars"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirmPassword">Confirm Password</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                type="submit"
                size="sm"
                loading={changingPassword}
                loadingText="Updating..."
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>Update Password</span>
              </Button>
            </div>
          </form>

          {/* Session Revocation Box */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-rose-200/80 bg-rose-50/40 p-5 lg:col-span-5">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-rose-800">
                <LogOut className="h-4 w-4" />
                <h3 className="text-sm font-semibold">
                  Emergency Session Revocation
                </h3>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Immediately invalidate every active refresh token and sign out your admin account across all browsers and devices. You will be redirected to sign in again.
              </p>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full border-rose-300 text-rose-700 hover:bg-rose-100/70"
              onClick={() => setConfirmRevokeAll(true)}
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out All Active Devices</span>
            </Button>
          </div>
        </div>

        {/* Active Devices & Sessions */}
        <div className="space-y-3 border-t border-border/70 pt-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Laptop className="h-4 w-4 text-brand" />
              <h3 className="text-sm font-semibold text-foreground">
                Active Signed-In Sessions ({sessionsQuery.data?.length ?? 0})
              </h3>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void sessionsQuery.refetch()}
            >
              Refresh
            </Button>
          </div>
          {sessionsQuery.isLoading ? (
            <p className="text-xs text-muted-foreground">Loading active sessions...</p>
          ) : (sessionsQuery.data ?? []).length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No active refresh token families found.
            </p>
          ) : (
            <div className="divide-y divide-border/70 rounded-xl border border-border">
              {(sessionsQuery.data ?? []).map((sess) => (
                <div
                  key={sess.familyId}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-foreground">
                        {summarizeUserAgent(sess.userAgent)}
                      </span>
                      {sess.isCurrent && (
                        <Badge variant="success">Current Browser</Badge>
                      )}
                    </div>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      IP: {sess.ipAddress ?? "—"} · Active{" "}
                      {new Date(sess.lastActiveAt).toLocaleString("en-BD")} · Expires{" "}
                      {new Date(sess.expiresAt).toLocaleDateString("en-BD")}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={revokingFamilyId === sess.familyId}
                    onClick={() => void handleRevokeSession(sess.familyId)}
                  >
                    {revokingFamilyId === sess.familyId ? "Revoking..." : "Revoke"}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </CardContent>

      <ConfirmDialog
        open={confirmRevokeAll}
        onClose={() => setConfirmRevokeAll(false)}
        onConfirm={() => void handleRevokeAll()}
        title="Sign Out All Active Sessions"
        description="This will revoke all refresh tokens across every browser/device and require you to sign in again."
        confirmLabel="Revoke All Sessions"
        loading={revokingAll}
      />
    </Card>
  );
}

function AdminProfileForm({ user }: { user: UserProfile }) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [avatarUrl, setAvatarUrl] = useState(user.avatar ?? "");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleAvatarUpload = async (file: File) => {
    setUploadingAvatar(true);
    setFeedback(null);
    try {
      const uploaded = await uploadAvatarRequest(file);
      const updatedUser = await updateProfileRequest({ avatar: uploaded.url });
      setAvatarUrl(updatedUser.avatar ?? uploaded.url);
      queryClient.setQueryData(["auth", "me"], updatedUser);
      setFeedback({ type: "success", text: "Profile photo updated." });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof ApiClientError
            ? err.message
            : "Unable to upload avatar image.",
      });
    } finally {
      setUploadingAvatar(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const updatedUser = await updateProfileRequest({
        name: name.trim(),
        phone: phone.trim() || undefined,
        avatar: avatarUrl.trim() ? avatarUrl.trim() : null,
      });
      queryClient.setQueryData(["auth", "me"], updatedUser);
      setName(updatedUser.name);
      setPhone(updatedUser.phone ?? "");
      setAvatarUrl(updatedUser.avatar ?? "");
      setFeedback({ type: "success", text: "Administrator profile saved." });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof ApiClientError
            ? err.message
            : "Unable to save profile.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <UserIcon className="h-4 w-4 text-brand" />
          <span>My Administrator Profile</span>
        </CardTitle>
        <Badge variant="default">{user.role}</Badge>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-surface-subtle/60 p-3.5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-carbon text-sm font-bold text-white">
              {avatarUrl && /^https?:\/\//i.test(avatarUrl) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt={name}
                  className="h-full w-full object-cover"
                />
              ) : (
                getInitials(name || user.name)
              )}
            </div>
            <div className="flex-1 min-w-[200px]">
              <p className="text-sm font-semibold text-foreground">
                {user.name}
              </p>
              <p className="text-xs text-muted-foreground">{user.email}</p>
            </div>
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleAvatarUpload(f);
                }}
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                loading={uploadingAvatar}
                loadingText="Uploading..."
                onClick={() => fileInputRef.current?.click()}
              >
                <Camera className="h-3.5 w-3.5" />
                Upload Photo
              </Button>
              {avatarUrl && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setAvatarUrl("")}
                >
                  Remove
                </Button>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="admin-prof-name">Display Name</Label>
              <Input
                id="admin-prof-name"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="admin-prof-phone">Phone Number</Label>
              <Input
                id="admin-prof-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="admin-prof-avatar">Avatar URL</Label>
              <Input
                id="admin-prof-avatar"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>
          </div>

          {feedback && (
            <p
              className={`text-xs font-medium ${
                feedback.type === "success"
                  ? "text-emerald-700"
                  : "text-red-600"
              }`}
            >
              {feedback.text}
            </p>
          )}

          <div className="flex justify-end">
            <Button type="submit" size="sm" loading={saving} loadingText="Saving...">
              <Save className="h-3.5 w-3.5" />
              Save Profile
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

export function SettingsManager() {
  const meQuery = useQuery({
    queryKey: ["auth", "me"],
    queryFn: fetchCurrentUser,
  });
  const settingsQuery = useQuery({
    queryKey: ["admin-settings"],
    queryFn: fetchAdminStoreSettings,
  });

  return (
    <div className="w-full space-y-6">
      <div className="sticky top-[72px] z-20 flex flex-col gap-3 rounded-2xl border border-border/90 bg-surface/92 px-4 py-3 shadow-[0_8px_24px_-14px_rgba(12,14,20,0.12)] backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
            Store &amp; Account Settings
          </h1>
          <p className="text-xs text-muted-foreground">
            Staff profile, delivery rules, payment wallets, and session security.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs">
          <a
            href="#admin-settings-profile"
            className="rounded-lg border border-border bg-surface-subtle px-2.5 py-1 font-medium text-foreground hover:border-brand/50"
          >
            Profile
          </a>
          <a
            href="#admin-settings-store"
            className="rounded-lg border border-border bg-surface-subtle px-2.5 py-1 font-medium text-foreground hover:border-brand/50"
          >
            Store Policies
          </a>
          <a
            href="#admin-settings-security"
            className="rounded-lg border border-border bg-surface-subtle px-2.5 py-1 font-medium text-foreground hover:border-brand/50"
          >
            Password &amp; Sessions
          </a>
        </div>
      </div>

      <div id="admin-settings-profile" className="scroll-mt-36">
        {meQuery.data && (
          <AdminProfileForm
            key={`${meQuery.data.id}-${meQuery.data.name}-${meQuery.data.phone ?? ""}-${meQuery.data.avatar ?? ""}`}
            user={meQuery.data}
          />
        )}
      </div>

      {settingsQuery.isLoading ? (
        <SettingsPageSkeleton />
      ) : settingsQuery.isError || !settingsQuery.data ? (
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-sm font-medium text-red-600">
              {settingsQuery.error instanceof ApiClientError
                ? settingsQuery.error.message
                : "Unable to load store settings."}
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => settingsQuery.refetch()}
            >
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          <div id="admin-settings-store" className="scroll-mt-36">
            <SettingsForm
              key={settingsQuery.data.updatedAt}
              initial={settingsQuery.data}
            />
          </div>
          <div id="admin-settings-security" className="scroll-mt-36">
            <AuthSecurityCard
              initial={settingsQuery.data}
              userEmail={meQuery.data?.email}
            />
          </div>
        </div>
      )}
    </div>
  );
}
