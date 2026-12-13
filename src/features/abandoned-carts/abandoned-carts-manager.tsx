"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Banknote,
  CheckCircle2,
  Clock,
  Mail,
  MailCheck,
  MessageCircle,
  RefreshCw,
  Send,
  ShoppingCart,
  TrendingUp,
} from "lucide-react";
import { useState } from "react";

import { CopyButton } from "@/components/shared/copy-button";
import { TableEmptyState, TableErrorState } from "@/components/shared/data-state";
import { SearchInput } from "@/components/shared/search-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { KpiRowSkeleton, LeadCardListSkeleton } from "@/components/ui/skeleton";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { formatDateTime } from "@/features/orders/order-badges";
import { ApiClientError } from "@/lib/api-client";
import { formatBdt } from "@/lib/utils";
import {
  fetchAbandonedCarts,
  sendAbandonedCartReminder,
  sendAbandonedCartWhatsApp,
} from "@/services/abandoned-carts.service";
import { fetchAdminCoupons } from "@/services/coupons.service";
import type { AbandonedCartRecord } from "@/types/api";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function formatIdleAge(dateStr: string): string {
  const diffMs = Math.max(0, Date.now() - new Date(dateStr).getTime());
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins}m idle`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h idle`;
  const days = Math.floor(hrs / 24);
  return `${days}d ${hrs % 24}h idle`;
}

export function AbandonedCartsManager() {
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [source, setSource] = useState<"ALL" | "CHECKOUT" | "CART">("ALL");
  const [reminded, setReminded] = useState<"ALL" | "SENT" | "PENDING">("ALL");
  const [minAgeMinutes, setMinAgeMinutes] = useState("15");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const [selectedRecord, setSelectedRecord] =
    useState<AbandonedCartRecord | null>(null);
  const [couponCode, setCouponCode] = useState("");
  const [customMessage, setCustomMessage] = useState("");
  const [sendingKey, setSendingKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const abandonedQuery = useQuery({
    queryKey: [
      "admin-abandoned-carts",
      page,
      source,
      reminded,
      minAgeMinutes,
      search,
    ],
    queryFn: () =>
      fetchAbandonedCarts({
        page,
        limit: 20,
        source,
        reminded,
        minAgeMinutes: Number(minAgeMinutes),
        search: search || undefined,
      }),
  });

  const couponsQuery = useQuery({
    queryKey: ["admin-coupons-active-picker"],
    queryFn: () => fetchAdminCoupons({ isActive: "true", limit: 50 }),
  });

  const items = abandonedQuery.data?.items ?? [];
  const summary = abandonedQuery.data?.summary;
  const meta = abandonedQuery.data?.meta;
  const activeCoupons = couponsQuery.data?.items ?? [];

  const handleSendReminder = async (
    rec: AbandonedCartRecord,
    coupon?: string,
    message?: string,
  ) => {
    const key = `${rec.source}:${rec.id}`;
    setSendingKey(key);
    setFeedback(null);
    try {
      const res = await sendAbandonedCartReminder(rec.source, rec.id, {
        couponCode: coupon?.trim() || undefined,
        customMessage: message?.trim() || undefined,
      });
      await queryClient.invalidateQueries({ queryKey: ["admin-abandoned-carts"] });
      setSelectedRecord(null);
      setCustomMessage("");
      setFeedback({
        type: res.emailDelivered === false ? "error" : "success",
        text:
          res.emailDelivered === false
            ? `Email delivery disabled in server config — reminder not sent to ${rec.customerEmail}.`
            : `Recovery email dispatched to ${rec.customerEmail}${
                res.recoveryCouponCode
                  ? ` with promo code ${res.recoveryCouponCode}`
                  : ""
              }.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof ApiClientError
            ? err.message
            : "Failed to send recovery email.",
      });
    } finally {
      setSendingKey(null);
    }
  };

  const handleSendWhatsApp = async (
    rec: AbandonedCartRecord,
    coupon?: string,
  ) => {
    const key = `wa:${rec.source}:${rec.id}`;
    setSendingKey(key);
    setFeedback(null);
    try {
      const res = await sendAbandonedCartWhatsApp(rec.source, rec.id, {
        couponCode: coupon?.trim() || undefined,
      });
      await queryClient.invalidateQueries({ queryKey: ["admin-abandoned-carts"] });
      if (/^https?:\/\//i.test(res.whatsappUrl)) {
        window.open(res.whatsappUrl, "_blank", "noopener,noreferrer");
      }
      setFeedback({
        type: "success",
        text: `WhatsApp recovery opened & logged for ${rec.customerName}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof ApiClientError
            ? err.message
            : "Failed to generate WhatsApp recovery link.",
      });
    } finally {
      setSendingKey(null);
    }
  };

  const hasFilters = Boolean(
    search || source !== "ALL" || reminded !== "ALL" || minAgeMinutes !== "15",
  );

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Abandoned Cart &amp; Checkout Recovery
          </h1>
          <p className="text-sm text-muted-foreground">
            Recover incomplete checkouts and idle carts with WhatsApp nudges and coupon-backed reminder emails.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => abandonedQuery.refetch()}
          disabled={abandonedQuery.isFetching}
        >
          <RefreshCw
            className={`h-4 w-4 ${abandonedQuery.isFetching ? "animate-spin" : ""}`}
          />
          <span>Refresh</span>
        </Button>
      </div>

      {/* KPI Strip */}
      {abandonedQuery.isLoading ? (
        <KpiRowSkeleton count={5} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Card className="transition-all duration-150 hover:-translate-y-0.5 hover:border-border">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Abandoned Sessions
                </p>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-surface-muted text-slate-600">
                  <ShoppingCart className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 font-mono text-2xl font-bold text-foreground">
                {summary?.totalAbandoned ?? 0}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Incomplete checkouts &amp; idle carts
              </p>
            </CardContent>
          </Card>

          <Card className="border-brand-border/70 bg-gradient-to-br from-brand-soft/45 to-surface transition-all duration-150 hover:-translate-y-0.5">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-brand">
                  Recoverable Value
                </p>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <Banknote className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 font-mono text-2xl font-bold text-brand">
                {formatBdt(summary?.recoverableAmount ?? "0")}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Total pending pipeline revenue
              </p>
            </CardContent>
          </Card>

          <Card className="transition-all duration-150 hover:-translate-y-0.5 hover:border-amber-300">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Awaiting Outreach
                </p>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <Clock className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 font-mono text-2xl font-bold text-amber-600">
                {summary?.unremindedCount ?? 0}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                No reminder sent yet
              </p>
            </CardContent>
          </Card>

          <Card className="transition-all duration-150 hover:-translate-y-0.5 hover:border-emerald-300">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Reminders Sent
                </p>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <MailCheck className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 font-mono text-2xl font-bold text-emerald-600">
                {summary?.remindedCount ?? 0}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Email or WhatsApp contacted
              </p>
            </CardContent>
          </Card>

          <Card className="transition-all duration-150 hover:-translate-y-0.5 hover:border-emerald-300">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Recovery Rate
                </p>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <TrendingUp className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 font-mono text-2xl font-bold text-emerald-700">
                {summary?.recoveryRatePercent ?? "0.0"}%
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {summary?.recoveredCount ?? 0} orders ({formatBdt(summary?.recoveredRevenue ?? "0")})
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {feedback.text}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Pipeline & Filters */}
      <Card>
        <CardHeader className="space-y-4 border-b border-border/70 pb-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <ShoppingCart className="h-4 w-4 text-brand" />
              <span>Recovery Queue ({meta?.total ?? items.length})</span>
            </CardTitle>

            {/* Quick Audience Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setSource("ALL");
                  setReminded("ALL");
                  setPage(1);
                }}
                className={`rounded-lg px-3 py-1.5 font-semibold transition-colors cursor-pointer ${
                  source === "ALL" && reminded === "ALL"
                    ? "bg-carbon text-white"
                    : "bg-surface-subtle text-muted-foreground hover:text-foreground"
                }`}
              >
                All Leads
              </button>
              <button
                type="button"
                onClick={() => {
                  setReminded("PENDING");
                  setPage(1);
                }}
                className={`rounded-lg px-3 py-1.5 font-semibold transition-colors cursor-pointer ${
                  reminded === "PENDING"
                    ? "bg-brand text-white"
                    : "bg-surface-subtle text-muted-foreground hover:text-foreground"
                }`}
              >
                Needs Outreach ({summary?.unremindedCount ?? 0})
              </button>
              <button
                type="button"
                onClick={() => {
                  setSource("CHECKOUT");
                  setPage(1);
                }}
                className={`rounded-lg px-3 py-1.5 font-semibold transition-colors cursor-pointer ${
                  source === "CHECKOUT"
                    ? "bg-amber-600 text-white"
                    : "bg-surface-subtle text-muted-foreground hover:text-foreground"
                }`}
              >
                Checkout Drop-offs
              </button>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSearch(searchInput.trim());
                setPage(1);
              }}
              className="lg:col-span-2"
            >
              <SearchInput
                value={searchInput}
                onChange={(val) => setSearchInput(val)}
                onClear={() => {
                  setSearch("");
                  setPage(1);
                }}
                placeholder="Search customer name, email, phone or product..."
              />
            </form>

            <Select
              value={source}
              onChange={(e) => {
                setSource(e.target.value as "ALL" | "CHECKOUT" | "CART");
                setPage(1);
              }}
            >
              <option value="ALL">All sources</option>
              <option value="CHECKOUT">Abandoned Checkouts</option>
              <option value="CART">Saved User Carts</option>
            </Select>

            <Select
              value={reminded}
              onChange={(e) => {
                setReminded(e.target.value as "ALL" | "SENT" | "PENDING");
                setPage(1);
              }}
            >
              <option value="ALL">All outreach states</option>
              <option value="PENDING">Not reminded yet</option>
              <option value="SENT">Already reminded</option>
            </Select>

            <Select
              value={minAgeMinutes}
              onChange={(e) => {
                setMinAgeMinutes(e.target.value);
                setPage(1);
              }}
            >
              <option value="0">All ages (0m+)</option>
              <option value="15">15+ mins idle</option>
              <option value="60">1+ hour idle</option>
              <option value="1440">24+ hours idle</option>
            </Select>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 pt-5">
          {abandonedQuery.isLoading ? (
            <LeadCardListSkeleton count={4} />
          ) : abandonedQuery.isError ? (
            <TableErrorState
              message={
                abandonedQuery.error instanceof ApiClientError
                  ? abandonedQuery.error.message
                  : "Unable to load abandoned carts."
              }
              onRetry={() => abandonedQuery.refetch()}
              retrying={abandonedQuery.isFetching}
            />
          ) : items.length === 0 ? (
            <TableEmptyState
              icon={<ShoppingCart className="h-5 w-5" />}
              title="No abandoned carts matching filter"
              description="Incomplete checkouts or idle logged-in carts older than the selected threshold will appear here."
              hasFilters={hasFilters}
              onResetFilters={() => {
                setSearchInput("");
                setSearch("");
                setSource("ALL");
                setReminded("ALL");
                setMinAgeMinutes("15");
                setPage(1);
              }}
            />
          ) : (
            <div className="space-y-3.5">
              {items.map((rec) => {
                const key = `${rec.source}:${rec.id}`;
                return (
                  <div
                    key={key}
                    className="group rounded-2xl border border-border/90 bg-surface p-5 transition-all duration-150 hover:border-brand/35 hover:shadow-[0_6px_20px_-10px_rgba(12,14,20,0.09)]"
                  >
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      {/* Left: Customer Identity & Cart Items Breakdown */}
                      <div className="flex items-start gap-3.5 min-w-0 flex-1">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-carbon font-mono text-xs font-bold text-white">
                          {getInitials(rec.customerName)}
                        </div>
                        <div className="min-w-0 flex-1 space-y-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-foreground">
                              {rec.customerName}
                            </p>
                            <Badge
                              variant={
                                rec.source === "CHECKOUT" ? "warning" : "neutral"
                              }
                            >
                              {rec.source === "CHECKOUT"
                                ? "Checkout Drop-off"
                                : "Saved Cart"}
                            </Badge>
                            <span className="inline-flex items-center gap-1 rounded-full bg-surface-subtle px-2 py-0.5 font-mono text-[11px] font-medium text-muted-foreground border border-border/70">
                              <Clock className="h-3 w-3 text-amber-500" />
                              {formatIdleAge(rec.abandonedAt)}
                            </span>
                            {rec.recoveryEmailSentAt && (
                              <Badge variant="success">
                                <CheckCircle2 className="mr-1 h-3 w-3" />
                                Emailed
                                {rec.recoveryCouponCode
                                  ? ` (${rec.recoveryCouponCode})`
                                  : ""}
                              </Badge>
                            )}
                            {rec.recoveryWhatsAppSentAt && (
                              <Badge variant="default">
                                <MessageCircle className="mr-1 h-3 w-3" />
                                WhatsApp Sent
                              </Badge>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1">
                              <span>{rec.customerEmail}</span>
                              <CopyButton value={rec.customerEmail} iconOnly />
                            </span>
                            {rec.customerPhone && (
                              <span className="inline-flex items-center gap-1 font-mono text-foreground">
                                <span>{rec.customerPhone}</span>
                                <CopyButton value={rec.customerPhone} iconOnly />
                              </span>
                            )}
                            <span>Since {formatDateTime(rec.abandonedAt)}</span>
                          </div>

                          {/* Items Pills */}
                          <div className="flex flex-wrap gap-2 pt-0.5">
                            {rec.items.map((it, idx) => (
                              <div
                                key={`${it.productName}-${idx}`}
                                className="inline-flex items-center gap-2 rounded-xl border border-border/75 bg-surface-subtle/80 px-3 py-1.5 text-xs"
                              >
                                <span className="font-medium text-foreground">
                                  {it.productName}
                                </span>
                                <span className="text-muted-foreground">
                                  {it.variantName}
                                </span>
                                <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-foreground border border-border/60">
                                  ×{it.quantity}
                                </span>
                                <span className="font-mono font-semibold text-brand">
                                  {formatBdt(it.lineTotal)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Right: Total Value & Recovery Controls */}
                      <div className="flex flex-col items-start gap-3 border-t border-border/60 pt-3 lg:items-end lg:border-t-0 lg:pt-0 shrink-0">
                        <div className="lg:text-right">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                            Recoverable Value · {rec.itemCount} item(s)
                          </p>
                          <p className="font-mono text-xl font-bold text-brand">
                            {formatBdt(rec.totalAmount)}
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {rec.customerPhone && (
                            <Button
                              size="sm"
                              variant="outline"
                              loading={sendingKey === `wa:${key}`}
                              loadingText="Opening..."
                              onClick={() =>
                                void handleSendWhatsApp(
                                  rec,
                                  rec.recoveryCouponCode ?? undefined,
                                )
                              }
                            >
                              <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                              <span>WhatsApp</span>
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedRecord(rec);
                              setCouponCode(rec.recoveryCouponCode ?? "");
                              setCustomMessage("");
                            }}
                          >
                            <Mail className="h-3.5 w-3.5" />
                            <span>Coupon &amp; Email</span>
                          </Button>
                          <Button
                            size="sm"
                            loading={sendingKey === key}
                            loadingText="Sending..."
                            onClick={() => void handleSendReminder(rec)}
                          >
                            <Send className="h-3.5 w-3.5" />
                            <span>Quick Remind</span>
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {meta && meta.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
              <span>
                Page {meta.page} of {meta.totalPages} ({meta.total} leads)
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= meta.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recovery Email Composer Modal */}
      <Dialog
        open={selectedRecord !== null}
        onClose={() => {
          if (!sendingKey) setSelectedRecord(null);
        }}
        title="Send Personalized Cart Recovery Email"
        description={
          selectedRecord
            ? `Win back ${selectedRecord.customerName} (${formatBdt(selectedRecord.totalAmount)}) with an optional incentive coupon.`
            : undefined
        }
        className="max-w-lg"
      >
        {selectedRecord && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSendReminder(selectedRecord, couponCode, customMessage);
            }}
            className="space-y-4"
          >
            <div className="rounded-xl border border-border bg-surface-subtle/80 p-3.5 text-xs">
              <div className="flex items-center justify-between font-semibold text-foreground">
                <span>{selectedRecord.customerName}</span>
                <span className="font-mono text-brand">
                  {formatBdt(selectedRecord.totalAmount)}
                </span>
              </div>
              <p className="mt-1 text-muted-foreground">
                Recipient: {selectedRecord.customerEmail}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="recoveryCoupon">
                Attach Promo Coupon (Optional)
              </Label>
              <Select
                id="recoveryCoupon"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
              >
                <option value="">No coupon code</option>
                {activeCoupons.map((c) => (
                  <option key={c.id} value={c.code}>
                    {c.code} — {c.discountValue}
                    {c.discountType === "PERCENTAGE" ? "% OFF" : " BDT OFF"}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="recoveryMsg">Custom Personal Note (Optional)</Label>
              <RichTextEditor
                id="recoveryMsg"
                compact
                outputFormat="text"
                value={customMessage}
                onChange={setCustomMessage}
                placeholder="e.g. Stock on your selected items is running low — complete checkout today for priority dispatch!"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button
                type="button"
                variant="outline"
                disabled={Boolean(sendingKey)}
                onClick={() => setSelectedRecord(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                loading={
                  sendingKey === `${selectedRecord.source}:${selectedRecord.id}`
                }
                loadingText="Dispatching..."
              >
                <Send className="h-3.5 w-3.5" />
                <span>Send Recovery Email</span>
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
