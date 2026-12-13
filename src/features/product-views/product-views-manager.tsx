"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Flame,
  Mail,
  MessageCircle,
  Package,
  RefreshCw,
  Send,
  Smartphone,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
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
import { Skeleton, TableRowsSkeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { formatDateTime } from "@/features/orders/order-badges";
import { ApiClientError } from "@/lib/api-client";
import { formatBdt } from "@/lib/utils";
import { fetchAdminCoupons } from "@/services/coupons.service";
import {
  fetchAdminProductViews,
  fetchMerchandisingInsights,
  sendProductViewMarketing,
} from "@/services/product-views.service";
import type { ProductViewLeadRecord } from "@/types/api";

export function ProductViewsManager() {
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<"VIEWS" | "ALGORITHM">("VIEWS");
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [purchaseStatus, setPurchaseStatus] = useState<
    "ALL" | "NOT_PURCHASED" | "PURCHASED"
  >("NOT_PURCHASED");
  const [marketingStatus, setMarketingStatus] = useState<
    "ALL" | "SENT" | "PENDING"
  >("ALL");
  const [minViews, setMinViews] = useState<"1" | "2" | "3">("1");

  const [selectedLead, setSelectedLead] =
    useState<ProductViewLeadRecord | null>(null);
  const [channel, setChannel] = useState<"EMAIL" | "SMS" | "BOTH">("EMAIL");
  const [couponCode, setCouponCode] = useState("");
  const [customMessage, setCustomMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const viewsQuery = useQuery({
    queryKey: [
      "admin-product-views",
      { page, search, purchaseStatus, marketingStatus, minViews },
    ],
    queryFn: () =>
      fetchAdminProductViews({
        page,
        limit: 20,
        search: search || undefined,
        purchaseStatus,
        marketingStatus,
        minViews: Number(minViews),
      }),
  });

  const insightsQuery = useQuery({
    queryKey: ["admin-merchandising-insights"],
    queryFn: () => fetchMerchandisingInsights(25),
    enabled: tab === "ALGORITHM",
  });

  const couponsQuery = useQuery({
    queryKey: ["admin-coupons", "active-for-retarget"],
    queryFn: () => fetchAdminCoupons({ isActive: "true", limit: 30 }),
    enabled: Boolean(selectedLead),
  });

  const openMarketingDialog = (lead: ProductViewLeadRecord) => {
    setSelectedLead(lead);
    setChannel(lead.contactPhone ? "BOTH" : "EMAIL");
    setCouponCode("");
    setCustomMessage("");
    setModalError(null);
  };

  const handleSendMarketing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLead) return;
    setSending(true);
    setModalError(null);

    try {
      const result = await sendProductViewMarketing(selectedLead.id, {
        channel,
        couponCode: couponCode.trim() || undefined,
        customMessage: customMessage.trim() || undefined,
      });
      await queryClient.invalidateQueries({ queryKey: ["admin-product-views"] });
      setFeedback(
        `Sent ${result.channel} offer to ${selectedLead.user.name} for "${selectedLead.product.name}".`,
      );
      setSelectedLead(null);
    } catch (err) {
      setModalError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to send marketing outreach.",
      );
    } finally {
      setSending(false);
    }
  };

  const leads = viewsQuery.data?.items ?? [];
  const meta = viewsQuery.data?.meta;
  const summary = viewsQuery.data?.summary;
  const insights = insightsQuery.data ?? [];

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Product View Intelligence &amp; Merchandising
          </h1>
          <p className="text-sm text-muted-foreground">
            See which logged-in shoppers viewed each gadget, retarget high-intent leads via SMS or Email, and inspect Selling Algorithm rankings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-border bg-surface p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setTab("VIEWS")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                tab === "VIEWS"
                  ? "bg-carbon text-white shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              Viewer Leads
            </button>
            <button
              type="button"
              onClick={() => setTab("ALGORITHM")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                tab === "ALGORITHM"
                  ? "bg-carbon text-white shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <TrendingUp className="h-3.5 w-3.5" />
              Selling Algorithm
            </button>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={viewsQuery.isFetching || insightsQuery.isFetching}
            onClick={() => {
              void viewsQuery.refetch();
              if (tab === "ALGORITHM") void insightsQuery.refetch();
            }}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${
                viewsQuery.isFetching || insightsQuery.isFetching
                  ? "animate-spin"
                  : ""
              }`}
            />
            Refresh
          </Button>
        </div>
      </div>

      {feedback && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {feedback}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-medium underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {tab === "VIEWS" ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card>
              <CardHeader className="pb-1.5">
                <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                  Tracked Viewer Leads
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="font-mono text-2xl font-bold text-foreground">
                  {viewsQuery.isLoading ? (
                    <Skeleton className="h-7 w-14" />
                  ) : (
                    summary?.totalTrackedLeads ?? 0
                  )}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {summary?.totalViewsCount ?? 0} authenticated product views
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-1.5">
                <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                  Unpurchased Hot Leads
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="font-mono text-2xl font-bold text-brand">
                  {viewsQuery.isLoading ? (
                    <Skeleton className="h-7 w-14" />
                  ) : (
                    summary?.hotUnpurchasedLeads ?? 0
                  )}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Viewed item without placing an order yet
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-1.5">
                <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                  Repeat High Intent (2+ Views)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="font-mono text-2xl font-bold text-amber-600">
                  {viewsQuery.isLoading ? (
                    <Skeleton className="h-7 w-14" />
                  ) : (
                    summary?.repeatHighIntentLeads ?? 0
                  )}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Returned multiple times — best SMS/Coupon targets
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-1.5">
                <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                  Outreach Sent
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="font-mono text-2xl font-bold text-emerald-600">
                  {viewsQuery.isLoading ? (
                    <Skeleton className="h-7 w-14" />
                  ) : (
                    summary?.marketingSentCount ?? 0
                  )}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  SMS or Email offers dispatched
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="space-y-3 border-b border-border/70 pb-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setPage(1);
                  setSearch(searchInput.trim());
                }}
                className="grid gap-3 md:grid-cols-2 lg:grid-cols-5"
              >
                <SearchInput
                  containerClassName="lg:col-span-2"
                  value={searchInput}
                  onChange={(val) => setSearchInput(val)}
                  onClear={() => {
                    setSearch("");
                    setPage(1);
                  }}
                  placeholder="Search customer name, phone, email or product..."
                />

                <Select
                  value={purchaseStatus}
                  onChange={(e) => {
                    setPurchaseStatus(
                      e.target.value as "ALL" | "NOT_PURCHASED" | "PURCHASED",
                    );
                    setPage(1);
                  }}
                >
                  <option value="NOT_PURCHASED">Not Purchased Yet</option>
                  <option value="ALL">All Viewers</option>
                  <option value="PURCHASED">Already Purchased</option>
                </Select>

                <Select
                  value={marketingStatus}
                  onChange={(e) => {
                    setMarketingStatus(
                      e.target.value as "ALL" | "SENT" | "PENDING",
                    );
                    setPage(1);
                  }}
                >
                  <option value="ALL">All Outreach</option>
                  <option value="PENDING">Not Contacted</option>
                  <option value="SENT">Offer Sent</option>
                </Select>

                <div className="flex gap-2">
                  <Select
                    value={minViews}
                    onChange={(e) => {
                      setMinViews(e.target.value as "1" | "2" | "3");
                      setPage(1);
                    }}
                  >
                    <option value="1">1+ views</option>
                    <option value="2">2+ views (Hot)</option>
                    <option value="3">3+ views (Very Hot)</option>
                  </Select>
                  <Button type="submit" variant="secondary">
                    Go
                  </Button>
                </div>
              </form>
            </CardHeader>

            <CardContent className="p-0">
              {viewsQuery.isLoading ? (
                <TableRowsSkeleton rows={5} cols={6} />
              ) : viewsQuery.isError ? (
                <TableErrorState
                  message={
                    viewsQuery.error instanceof ApiClientError
                      ? viewsQuery.error.message
                      : "Unable to load product views."
                  }
                  onRetry={() => viewsQuery.refetch()}
                  retrying={viewsQuery.isFetching}
                />
              ) : leads.length === 0 ? (
                <TableEmptyState
                  icon={<Eye className="h-5 w-5" />}
                  title="No matching authenticated product views"
                  description="When logged-in shoppers browse product pages, their intent and contact details appear here for SMS/Email outreach."
                  hasFilters={Boolean(
                    search ||
                      purchaseStatus !== "NOT_PURCHASED" ||
                      marketingStatus !== "ALL" ||
                      minViews !== "1",
                  )}
                  onResetFilters={() => {
                    setSearchInput("");
                    setSearch("");
                    setPurchaseStatus("ALL");
                    setMarketingStatus("ALL");
                    setMinViews("1");
                    setPage(1);
                  }}
                />
              ) : (
                <>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Customer</TableHead>
                        <TableHead>Viewed Product</TableHead>
                        <TableHead>Intent</TableHead>
                        <TableHead>Last Viewed</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Retargeting Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {leads.map((lead) => (
                        <TableRow key={lead.id}>
                          <TableCell>
                            <p className="font-semibold text-foreground">
                              {lead.user.name}
                            </p>
                            <div className="flex items-center gap-1">
                              <p className="text-xs text-muted-foreground">
                                {lead.user.email}
                              </p>
                              <CopyButton value={lead.user.email} iconOnly />
                            </div>
                            {lead.contactPhone ? (
                              <div className="flex items-center gap-1">
                                <p className="font-mono text-xs text-brand">
                                  {lead.contactPhone}
                                </p>
                                <CopyButton value={lead.contactPhone} iconOnly />
                              </div>
                            ) : (
                              <p className="text-[11px] text-zinc-400">
                                No phone on file
                              </p>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              {lead.product.thumbnailUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={lead.product.thumbnailUrl}
                                  alt={lead.product.name}
                                  className="h-10 w-10 shrink-0 rounded-lg border border-border bg-white object-cover"
                                />
                              ) : (
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-zinc-400">
                                  <Package className="h-4 w-4" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <Link
                                  href={`/admin/products/${lead.product.id}`}
                                  className="font-medium text-foreground hover:text-brand hover:underline"
                                >
                                  {lead.product.name}
                                </Link>
                                <p className="text-xs text-muted-foreground">
                                  {lead.lastVariant
                                    ? `${lead.lastVariant.name} · `
                                    : ""}
                                  {lead.product.minPrice
                                    ? formatBdt(lead.product.minPrice)
                                    : "—"}
                                </p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                lead.viewCount >= 3
                                  ? "danger"
                                  : lead.viewCount >= 2
                                    ? "warning"
                                    : "neutral"
                              }
                              className="font-mono"
                            >
                              {lead.viewCount >= 2 && (
                                <Flame className="h-3 w-3" />
                              )}
                              {lead.viewCount} view{lead.viewCount > 1 ? "s" : ""}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {formatDateTime(lead.lastViewedAt)}
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <Badge
                                variant={
                                  lead.hasPurchasedProduct ? "success" : "default"
                                }
                              >
                                {lead.hasPurchasedProduct
                                  ? "Purchased"
                                  : "Hot Lead"}
                              </Badge>
                              {lead.lastMarketingSentAt && (
                                <p className="text-[11px] text-emerald-700">
                                  Sent via {lead.lastMarketingChannel}
                                  {lead.lastMarketingCouponCode
                                    ? ` (${lead.lastMarketingCouponCode})`
                                    : ""}
                                </p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {lead.whatsappUrl &&
                                /^https?:\/\//i.test(lead.whatsappUrl) && (
                                  <a
                                    href={lead.whatsappUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                                  >
                                    <MessageCircle className="h-3.5 w-3.5" />
                                    WhatsApp
                                  </Button>
                                </a>
                              )}
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => openMarketingDialog(lead)}
                              >
                                <Send className="h-3.5 w-3.5" />
                                SMS / Email
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>

                  {meta && meta.totalPages > 1 && (
                    <div className="flex items-center justify-between border-t border-border px-5 py-3 text-xs text-muted-foreground">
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
                          <ChevronLeft className="h-3.5 w-3.5" />
                          Previous
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={page >= meta.totalPages}
                          onClick={() => setPage((p) => p + 1)}
                        >
                          Next
                          <ChevronRight className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </>
      ) : (
        <Card>
          <CardHeader className="border-b border-border/70 pb-4">
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-brand" />
              <span>
                Advanced Selling Algorithm — Live Merchandising Leaderboard
              </span>
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Scores combine 14-day sales velocity, lifetime traction, customer views, verified review ratings, live stock health, flash deal boosts, and launch freshness.
            </p>
          </CardHeader>
          <CardContent className="p-0">
            {insightsQuery.isLoading ? (
              <div className="space-y-3 p-5">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : insightsQuery.isError ? (
              <div className="p-6 text-center text-sm font-medium text-red-700">
                Unable to load merchandising rankings.
              </div>
            ) : insights.length === 0 ? (
              <div className="p-10 text-center text-xs text-muted-foreground">
                Publish active products to inspect live merchandising scores.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Rank</TableHead>
                    <TableHead>Product</TableHead>
                    <TableHead>Selling Score</TableHead>
                    <TableHead>14d Velocity</TableHead>
                    <TableHead>Views / Sales</TableHead>
                    <TableHead>Est. Conv.</TableHead>
                    <TableHead>Signals</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {insights.map((item, idx) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-mono text-xs font-bold text-muted-foreground">
                        #{idx + 1}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          {item.thumbnailUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={item.thumbnailUrl}
                              alt={item.name}
                              className="h-9 w-9 rounded-lg border border-border bg-white object-cover"
                            />
                          ) : (
                            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-muted text-zinc-400">
                              <Package className="h-4 w-4" />
                            </div>
                          )}
                          <div>
                            <Link
                              href={`/admin/products/${item.id}`}
                              className="font-medium text-foreground hover:text-brand hover:underline"
                            >
                              {item.name}
                            </Link>
                            <p className="text-xs text-muted-foreground">
                              {item.categoryName} ·{" "}
                              {item.minPrice ? formatBdt(item.minPrice) : "—"}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="default" className="font-mono">
                          {item.sellingScore.toFixed(1)} pts
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs font-semibold text-foreground">
                        {item.recentUnits14d} sold (14d)
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {item.viewCount} views · {item.salesCount} total sold
                      </TableCell>
                      <TableCell className="font-mono text-xs font-semibold text-emerald-700">
                        {item.conversionRatePercent}%
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          <Badge variant={item.inStock ? "success" : "danger"}>
                            {item.inStock ? "In Stock" : "Out of Stock"}
                          </Badge>
                          {item.hasFlashSale && (
                            <Badge variant="warning">Flash Deal</Badge>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      <Dialog
        open={Boolean(selectedLead)}
        onClose={() => {
          if (!sending) setSelectedLead(null);
        }}
        title="Send Personalized Product Promo"
        description={
          selectedLead
            ? `Reach ${selectedLead.user.name} about "${selectedLead.product.name}"`
            : undefined
        }
      >
        {selectedLead && (
          <form onSubmit={handleSendMarketing} className="space-y-4">
            <div className="rounded-xl border border-border bg-surface-muted/50 p-3 text-xs">
              <p className="font-semibold text-foreground">
                {selectedLead.user.name} ({selectedLead.viewCount} view
                {selectedLead.viewCount > 1 ? "s" : ""})
              </p>
              <p className="text-muted-foreground">{selectedLead.user.email}</p>
              {selectedLead.contactPhone && (
                <p className="font-mono text-brand">{selectedLead.contactPhone}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Outreach Channel</Label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { value: "EMAIL", label: "Email", icon: Mail },
                    { value: "SMS", label: "SMS", icon: Smartphone },
                    { value: "BOTH", label: "Both", icon: Send },
                  ] as const
                ).map((opt) => {
                  const Icon = opt.icon;
                  const disabled =
                    (opt.value === "SMS" || opt.value === "BOTH") &&
                    !selectedLead.contactPhone;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={disabled}
                      onClick={() => setChannel(opt.value)}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${
                        channel === opt.value
                          ? "border-brand bg-brand-soft text-brand"
                          : "border-border bg-surface text-foreground hover:border-slate-300"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="retargCoupon">Attach Active Promo Code (Optional)</Label>
              <Select
                id="retargCoupon"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
              >
                <option value="">No coupon code</option>
                {(couponsQuery.data?.items ?? []).map((c) => (
                  <option key={c.id} value={c.code}>
                    {c.code} (
                    {c.discountType === "PERCENTAGE"
                      ? `${c.discountValue}% off`
                      : `৳${c.discountValue} off`}
                    )
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="retargMsg">Custom Marketing Message (Optional)</Label>
              <RichTextEditor
                id="retargMsg"
                compact
                outputFormat="text"
                value={customMessage}
                onChange={setCustomMessage}
                placeholder={`Exclusive Dhaka delivery deal on ${selectedLead.product.name} — limited stock remaining!`}
              />
            </div>

            {modalError && (
              <p className="text-xs font-medium text-red-600">{modalError}</p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSelectedLead(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={sending}>
                <Send className="h-3.5 w-3.5" />
                {sending ? "Sending..." : `Send via ${channel}`}
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
