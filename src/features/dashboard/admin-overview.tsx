"use client";

import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  Boxes,
  CheckCircle2,
  CreditCard,
  Layers,
  Package,
  Plus,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Skeleton,
  SkeletonDark,
  TableRowsSkeleton,
} from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  formatDateTime,
  OrderStatusBadge,
} from "@/features/orders/order-badges";
import { ApiClientError } from "@/lib/api-client";
import { formatBdt } from "@/lib/utils";
import {
  fetchAnalyticsOverview,
  fetchFinancialAnalytics,
  fetchGrowthAnalytics,
} from "@/services/analytics.service";
import { fetchHealthReady, fetchProducts } from "@/services/catalog.service";
import { fetchInventoryAlerts } from "@/services/inventory.service";
import type { ProductStatus } from "@/types/api";

function getStatusBadgeVariant(
  status: ProductStatus,
): "success" | "warning" | "neutral" {
  switch (status) {
    case "ACTIVE":
      return "success";
    case "DRAFT":
      return "warning";
    case "ARCHIVED":
      return "neutral";
  }
}

export function AdminOverview() {
  const [rightTab, setRightTab] = useState<"STOCK" | "PRODUCTS">("STOCK");
  const [hoveredSparkIdx, setHoveredSparkIdx] = useState<number | null>(null);

  const productsQuery = useQuery({
    queryKey: ["admin", "overview", "products"],
    queryFn: () => fetchProducts({ limit: 5 }),
  });

  const healthQuery = useQuery({
    queryKey: ["admin", "overview", "health"],
    queryFn: fetchHealthReady,
  });

  const inventoryAlertsQuery = useQuery({
    queryKey: ["admin", "overview", "inventory-alerts"],
    queryFn: fetchInventoryAlerts,
  });

  const analyticsQuery = useQuery({
    queryKey: ["analytics-overview"],
    queryFn: fetchAnalyticsOverview,
  });

  // Admin-only enrichment queries (gracefully return null for Moderators on 403)
  const financialQuery = useQuery({
    queryKey: ["admin", "overview", "financial-7d"],
    retry: false,
    queryFn: () =>
      fetchFinancialAnalytics("7d").catch((err) => {
        if (err instanceof ApiClientError && err.statusCode === 403) return null;
        throw err;
      }),
  });

  const growthQuery = useQuery({
    queryKey: ["admin", "overview", "growth-30d"],
    retry: false,
    queryFn: () =>
      fetchGrowthAnalytics("30d").catch((err) => {
        if (err instanceof ApiClientError && err.statusCode === 403) return null;
        throw err;
      }),
  });

  const isRefreshing =
    productsQuery.isFetching ||
    healthQuery.isFetching ||
    inventoryAlertsQuery.isFetching ||
    analyticsQuery.isFetching ||
    financialQuery.isFetching ||
    growthQuery.isFetching;

  const refetchAll = () => {
    void productsQuery.refetch();
    void healthQuery.refetch();
    void inventoryAlertsQuery.refetch();
    void analyticsQuery.refetch();
    void financialQuery.refetch();
    void growthQuery.refetch();
  };

  const dbHealthy = healthQuery.data?.services?.database === "healthy";
  const products = productsQuery.data?.items ?? [];
  const invSummary = inventoryAlertsQuery.data?.summary;
  const lowStockItems = inventoryAlertsQuery.data?.lowStockItems ?? [];
  const analytics = analyticsQuery.data;
  const financial7d = financialQuery.data;
  const growth30d = growthQuery.data;

  const sparkBars = useMemo(() => {
    const raw = financial7d?.dailySeries ?? [];
    const slice = raw.slice(-7);
    const maxRev = Math.max(1, ...slice.map((d) => Number(d.revenue) || 0));
    return slice.map((d) => ({
      date: d.date,
      shortDate: d.date.slice(5),
      orders: d.orders,
      revenue: Number(d.revenue) || 0,
      heightPct: Math.max(
        10,
        Math.round(((Number(d.revenue) || 0) / maxRev) * 100),
      ),
    }));
  }, [financial7d?.dailySeries]);

  const activeSpark =
    hoveredSparkIdx !== null && hoveredSparkIdx < sparkBars.length
      ? sparkBars[hoveredSparkIdx]
      : sparkBars[sparkBars.length - 1];

  const pipeline = useMemo(() => {
    const s = analytics?.orders.byStatus;
    const total = Math.max(1, analytics?.orders.total ?? 0);
    if (!s) return [];
    const stages = [
      {
        label: "Pending",
        count: s.PENDING,
        color: "bg-amber-400",
        text: "text-amber-700",
      },
      {
        label: "Confirmed",
        count: s.CONFIRMED,
        color: "bg-sky-500",
        text: "text-sky-700",
      },
      {
        label: "Processing / Packed",
        count: s.PROCESSING + s.PACKED,
        color: "bg-indigo-500",
        text: "text-indigo-700",
      },
      {
        label: "Shipped",
        count: s.SHIPPED,
        color: "bg-brand",
        text: "text-brand",
      },
      {
        label: "Delivered",
        count: s.DELIVERED,
        color: "bg-emerald-500",
        text: "text-emerald-700",
      },
      {
        label: "Cancelled / Returned",
        count:
          s.CANCELLED + s.RETURN_REQUESTED + s.RETURNED + s.REFUNDED,
        color: "bg-zinc-400",
        text: "text-zinc-600",
      },
    ];
    return stages.map((st) => ({
      ...st,
      pct: analytics?.orders.total
        ? Math.round((st.count / total) * 100)
        : 0,
    }));
  }, [analytics]);

  const revenueDelta = growth30d?.deltas.grossSales.changePercent;

  return (
    <div className="w-full space-y-5">
      {/* Row 1: Executive Bento Hero (8-col Carbon Pulse + 4-col Action Queue) */}
      <div className="grid gap-5 xl:grid-cols-12">
        {/* Left: Carbon Signal Revenue & Sparkline Hero */}
        <section className="OZYIN-grid-bg relative flex flex-col justify-between overflow-hidden rounded-2xl border border-carbon bg-carbon p-5 text-white shadow-[0_18px_42px_-18px_rgba(12,14,20,0.55)] sm:p-6 xl:col-span-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-brand/25 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-1/4 h-px w-2/3 bg-gradient-to-r from-transparent via-brand/60 to-transparent"
          />

          {/* Hero Top Bar */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-zinc-200">
                <span
                  className={`h-2 w-2 rounded-full ${
                    healthQuery.isLoading
                      ? "bg-zinc-400"
                      : dbHealthy
                        ? "bg-emerald-400"
                        : "bg-red-400"
                  }`}
                />
                {healthQuery.isLoading
                  ? "Checking platform..."
                  : dbHealthy
                    ? "Platform Live"
                    : "DB Attention"}
              </span>
              <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-zinc-300">
                Bangladesh • BDT
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link href="/admin/products/new">
                <Button size="sm">
                  <Plus className="h-3.5 w-3.5" />
                  <span>New Product</span>
                </Button>
              </Link>
              <Link href="/admin/flash-sales">
                <Button
                  size="sm"
                  variant="outline"
                  className="border-white/15 bg-white/5 text-zinc-100 hover:bg-white/10"
                >
                  <Zap className="h-3.5 w-3.5 text-brand" />
                  <span className="hidden sm:inline">Flash Sale</span>
                </Button>
              </Link>
              <Link href="/admin/bundles">
                <Button
                  size="sm"
                  variant="outline"
                  className="border-white/15 bg-white/5 text-zinc-100 hover:bg-white/10"
                >
                  <Layers className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="hidden sm:inline">Bundles</span>
                </Button>
              </Link>
              <Button
                type="button"
                size="icon"
                variant="outline"
                onClick={refetchAll}
                disabled={isRefreshing}
                aria-label="Refresh dashboard data"
                className="h-8 w-8 border-white/15 bg-white/5 text-zinc-200 hover:bg-white/10"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
                />
              </Button>
            </div>
          </div>

          {/* Hero Middle: Revenue Figure + 7-Day Sparkline */}
          <div className="relative z-10 mt-6 grid items-end gap-6 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-7">
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Lifetime Gross Revenue
                </span>
                {revenueDelta !== undefined && revenueDelta !== null && (
                  <span
                    className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold ${
                      Number(revenueDelta) >= 0
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-red-500/15 text-red-300"
                    }`}
                  >
                    <TrendingUp className="h-3 w-3" />
                    {Number(revenueDelta) >= 0
                      ? `+${revenueDelta}%`
                      : `${revenueDelta}%`}{" "}
                    30d
                  </span>
                )}
              </div>

              {analyticsQuery.isLoading ? (
                <SkeletonDark className="h-10 w-52" />
              ) : (
                <div className="font-mono text-3xl font-bold tracking-tight tabular-nums text-white sm:text-4xl">
                  {formatBdt(analytics?.revenue.grossRevenue)}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs">
                <div>
                  <span className="text-zinc-400">Collected Cash: </span>
                  {analyticsQuery.isLoading ? (
                    <SkeletonDark className="inline-block h-3.5 w-20 align-middle" />
                  ) : (
                    <span className="font-mono font-semibold text-emerald-400">
                      {formatBdt(analytics?.revenue.collectedRevenue)}
                    </span>
                  )}
                </div>
                <div>
                  <span className="text-zinc-400">Pending COD: </span>
                  {analyticsQuery.isLoading ? (
                    <SkeletonDark className="inline-block h-3.5 w-20 align-middle" />
                  ) : (
                    <span className="font-mono font-semibold text-amber-300">
                      {formatBdt(analytics?.revenue.pendingCollection)}
                    </span>
                  )}
                </div>
                {growth30d && (
                  <div>
                    <span className="text-zinc-400">30d AOV: </span>
                    <span className="font-mono font-semibold text-zinc-100">
                      {formatBdt(growth30d.deltas.averageOrderValue.current)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Embedded 7-Day Interactive Mini-Chart */}
            <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3.5 lg:col-span-5">
              <div className="mb-2 flex items-center justify-between text-[11px]">
                <span className="font-medium text-zinc-300">
                  7-Day Sales Velocity
                </span>
                {activeSpark ? (
                  <span className="font-mono font-semibold text-brand">
                    {activeSpark.shortDate}: {formatBdt(activeSpark.revenue)}
                  </span>
                ) : (
                  <span className="text-zinc-500">Live window</span>
                )}
              </div>

              {sparkBars.length === 0 ? (
                <div className="flex h-16 items-center justify-center text-xs text-zinc-500">
                  {financialQuery.isLoading
                    ? "Loading daily velocity..."
                    : "No order velocity in last 7 days"}
                </div>
              ) : (
                <div className="flex h-16 items-end gap-1.5 pt-2">
                  {sparkBars.map((bar, idx) => (
                    <button
                      key={bar.date}
                      type="button"
                      onMouseEnter={() => setHoveredSparkIdx(idx)}
                      onFocus={() => setHoveredSparkIdx(idx)}
                      className="group flex flex-1 flex-col items-center gap-1 focus:outline-none"
                      aria-label={`${bar.date}: ${formatBdt(bar.revenue)}`}
                    >
                      <div className="flex h-12 w-full items-end">
                        <div
                          style={{ height: `${bar.heightPct}%` }}
                          className={`w-full rounded-t-sm transition-all duration-150 ${
                            activeSpark?.date === bar.date
                              ? "bg-brand shadow-[0_0_12px_rgba(250,81,0,0.5)]"
                              : "bg-brand/45 group-hover:bg-brand/80"
                          }`}
                        />
                      </div>
                      <span className="font-mono text-[9px] text-zinc-500">
                        {bar.shortDate.slice(3)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Right: Operational Action Queue */}
        <Card className="flex flex-col justify-between xl:col-span-4">
          <CardHeader className="border-b border-border/70 pb-3">
            <CardTitle className="text-sm font-semibold">
              Action Required Today
            </CardTitle>
            <CardDescription className="text-xs">
              Direct shortcuts to active store bottlenecks
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2.5 pt-4">
            <Link
              href="/admin/orders"
              className="group flex items-center justify-between rounded-xl border border-border/80 bg-surface-subtle/60 px-3.5 py-2.5 transition-all hover:border-brand/40 hover:bg-surface"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                  <ShoppingBag className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    Pending Orders
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Confirm &amp; pack awaiting dispatch
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {analyticsQuery.isLoading ? (
                  <Skeleton className="h-5 w-8 rounded-full" />
                ) : (
                  <Badge
                    variant={
                      (analytics?.orders.byStatus.PENDING ?? 0) > 0
                        ? "warning"
                        : "neutral"
                    }
                    className="font-mono"
                  >
                    {analytics?.orders.byStatus.PENDING ?? 0}
                  </Badge>
                )}
                <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-brand" />
              </div>
            </Link>

            <Link
              href="/admin/payments"
              className="group flex items-center justify-between rounded-xl border border-border/80 bg-surface-subtle/60 px-3.5 py-2.5 transition-all hover:border-brand/40 hover:bg-surface"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand">
                  <CreditCard className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    Verify Manual TrxIDs
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    bKash &amp; Nagad payment queue
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {analyticsQuery.isLoading ? (
                  <Skeleton className="h-5 w-8 rounded-full" />
                ) : (
                  <Badge
                    variant={
                      (analytics?.payments.pendingVerificationCount ?? 0) > 0
                        ? "warning"
                        : "neutral"
                    }
                    className="font-mono"
                  >
                    {analytics?.payments.pendingVerificationCount ?? 0}
                  </Badge>
                )}
                <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-brand" />
              </div>
            </Link>

            <Link
              href="/admin/inventory"
              className="group flex items-center justify-between rounded-xl border border-border/80 bg-surface-subtle/60 px-3.5 py-2.5 transition-all hover:border-brand/40 hover:bg-surface"
            >
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                    (invSummary?.lowStockCount ?? 0) > 0
                      ? "bg-red-50 text-red-600"
                      : "bg-emerald-50 text-emerald-600"
                  }`}
                >
                  <Boxes className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    Low Stock SKUs
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {invSummary?.totalSkus ?? 0} total tracked variants
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {inventoryAlertsQuery.isLoading ? (
                  <Skeleton className="h-5 w-8 rounded-full" />
                ) : (
                  <Badge
                    variant={
                      (invSummary?.lowStockCount ?? 0) > 0 ? "danger" : "success"
                    }
                    className="font-mono"
                  >
                    {invSummary?.lowStockCount ?? 0}
                  </Badge>
                )}
                <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-brand" />
              </div>
            </Link>

            <Link
              href="/admin/analytics"
              className="group flex items-center justify-between rounded-xl border border-border/80 bg-surface-subtle/60 px-3.5 py-2.5 transition-all hover:border-brand/40 hover:bg-surface"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                  <TrendingUp className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    Growth, CAC &amp; UTM ROI
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Inspect P&amp;L, cohorts &amp; dead stock
                  </p>
                </div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-brand" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Row 2: High-Signal Consolidated 4-Metric Strip */}
      <section
        aria-label="Store performance KPIs"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <Card className="transition-all duration-150 hover:-translate-y-0.5 hover:border-emerald-300">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              7d Gross Profit / Paid
            </CardTitle>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <Banknote className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent className="space-y-1">
            {analyticsQuery.isLoading ? (
              <Skeleton className="h-7 w-28" />
            ) : financial7d ? (
              <>
                <div className="font-mono text-2xl font-bold tabular-nums text-emerald-700">
                  {formatBdt(financial7d.summary.estimatedGrossProfit)}
                </div>
                <p className="text-xs text-muted-foreground">
                  Margin {financial7d.summary.grossMarginPercent}% · Net{" "}
                  {formatBdt(financial7d.summary.estimatedNetProfit)}
                </p>
              </>
            ) : (
              <>
                <div className="font-mono text-2xl font-bold tabular-nums text-emerald-700">
                  {formatBdt(analytics?.revenue.collectedRevenue)}
                </div>
                <p className="text-xs text-muted-foreground">
                  {analytics?.payments.paidCount ?? 0} verified paid orders
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="transition-all duration-150 hover:-translate-y-0.5 hover:border-brand/35">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Orders Volume
            </CardTitle>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand">
              <ShoppingBag className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent className="space-y-1">
            {analyticsQuery.isLoading ? (
              <Skeleton className="h-7 w-20" />
            ) : (
              <>
                <div className="flex items-baseline gap-2">
                  <span className="font-mono text-2xl font-bold tabular-nums text-foreground">
                    {analytics?.orders.total ?? 0}
                  </span>
                  <Badge variant="success">
                    {analytics?.orders.byStatus.DELIVERED ?? 0} delivered
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {analytics?.orders.activeCount ?? 0} active non-cancelled orders
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="transition-all duration-150 hover:-translate-y-0.5 hover:border-brand/35">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Catalog Footprint
            </CardTitle>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Package className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent className="space-y-1">
            {analyticsQuery.isLoading ? (
              <Skeleton className="h-7 w-24" />
            ) : (
              <>
                <div className="flex items-baseline gap-2">
                  <span className="font-mono text-2xl font-bold tabular-nums text-foreground">
                    {analytics?.catalog.activeProducts ?? 0}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    active ({analytics?.catalog.draftProducts ?? 0} drafts)
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {analytics?.catalog.totalCategories ?? 0} categories ·{" "}
                  {analytics?.catalog.totalBrands ?? 0} brands
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="transition-all duration-150 hover:-translate-y-0.5 hover:border-brand/35">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Customer Base
            </CardTitle>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Users className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent className="space-y-1">
            {analyticsQuery.isLoading ? (
              <Skeleton className="h-7 w-24" />
            ) : (
              <>
                <div className="flex items-baseline gap-2">
                  <span className="font-mono text-2xl font-bold tabular-nums text-foreground">
                    {analytics?.customers.totalCustomers ?? 0}
                  </span>
                  {growth30d && (
                    <Badge variant="default">
                      {growth30d.cohorts.repeatPurchaseRatePercent}% repeat
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {analytics?.customers.activeCustomers ?? 0} active ·{" "}
                  {analytics?.customers.staffCount ?? 0} staff accounts
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Row 3: Order Fulfillment Pipeline Bar */}
      <Card>
        <CardContent className="space-y-3 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-brand" />
              <span className="text-xs font-semibold uppercase tracking-wider text-foreground">
                Fulfillment Pipeline Distribution
              </span>
            </div>
            <Link
              href="/admin/orders"
              className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
            >
              Open fulfillment board <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-surface-muted">
            {pipeline.map((st) =>
              st.count > 0 ? (
                <div
                  key={st.label}
                  style={{ width: `${Math.max(4, st.pct)}%` }}
                  className={`${st.color} transition-all`}
                  title={`${st.label}: ${st.count} (${st.pct}%)`}
                />
              ) : null,
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs">
            {pipeline.map((st) => (
              <div key={st.label} className="flex items-center gap-1.5">
                <span className={`h-2 w-2 rounded-full ${st.color}`} />
                <span className="text-muted-foreground">{st.label}:</span>
                <span className={`font-mono font-semibold ${st.text}`}>
                  {st.count}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Row 4: Asymmetric Workbench (7-col Live Orders + 5-col Tabbed Watchlist & Products) */}
      <div className="grid gap-5 xl:grid-cols-12">
        {/* Left: Live Checkout Orders Table */}
        <Card className="xl:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between border-b border-border/70 pb-4">
            <div>
              <CardTitle className="text-base">Recent Live Orders</CardTitle>
              <CardDescription>
                Latest checkout conversions across Dhaka &amp; Nationwide
              </CardDescription>
            </div>
            <Link href="/admin/orders">
              <Button variant="outline" size="sm">
                All orders
              </Button>
            </Link>
          </CardHeader>

          <CardContent className="p-0">
            {analyticsQuery.isLoading ? (
              <div className="p-5">
                <TableRowsSkeleton rows={6} cols={5} />
              </div>
            ) : (analytics?.recentOrders.length ?? 0) === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                <ShoppingBag className="mb-2 h-7 w-7 text-zinc-400" />
                <p className="text-sm font-medium text-foreground">
                  No orders placed yet
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Incoming customer checkouts will stream here automatically.
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {analytics!.recentOrders.slice(0, 6).map((order) => (
                    <TableRow key={order.id}>
                      <TableCell>
                        <Link
                          href={`/admin/orders/${order.id}`}
                          className="font-mono text-xs font-semibold text-brand hover:underline"
                        >
                          {order.orderNumber}
                        </Link>
                        <div className="text-[11px] text-muted-foreground">
                          {order._count.items}{" "}
                          {order._count.items === 1 ? "item" : "items"} ·{" "}
                          {formatDateTime(order.createdAt)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-xs font-medium text-foreground">
                          {order.customerName}
                        </div>
                        <div className="font-mono text-[11px] text-muted-foreground">
                          {order.customerPhone}
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="rounded-md border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground">
                          {order.payment?.method ?? "COD"}
                        </span>
                      </TableCell>
                      <TableCell>
                        <OrderStatusBadge status={order.status} />
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs font-semibold tabular-nums text-foreground">
                        {formatBdt(order.totalAmount)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Right: Tabbed Low-Stock Watchlist & Latest Products */}
        <Card className="xl:col-span-5">
          <CardHeader className="flex flex-col gap-3 border-b border-border/70 pb-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex rounded-lg border border-border bg-surface-subtle p-0.5">
              <button
                type="button"
                onClick={() => setRightTab("STOCK")}
                className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                  rightTab === "STOCK"
                    ? "bg-surface text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Low Stock ({lowStockItems.length})
              </button>
              <button
                type="button"
                onClick={() => setRightTab("PRODUCTS")}
                className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                  rightTab === "PRODUCTS"
                    ? "bg-surface text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Latest Catalog
              </button>
            </div>
            <Link
              href={rightTab === "STOCK" ? "/admin/inventory" : "/admin/products"}
              className="text-xs font-medium text-brand hover:underline"
            >
              {rightTab === "STOCK" ? "Manage Stock" : "All Products"}
            </Link>
          </CardHeader>

          <CardContent className="pt-4">
            {rightTab === "STOCK" ? (
              inventoryAlertsQuery.isLoading ? (
                <div className="space-y-2.5">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <Skeleton key={idx} className="h-14 w-full rounded-xl" />
                  ))}
                </div>
              ) : lowStockItems.length === 0 ? (
                <div className="flex items-center gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-4 text-xs text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>All tracked variant SKUs are well stocked.</span>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {lowStockItems.slice(0, 6).map((item) => (
                    <Link
                      key={item.id}
                      href={`/admin/products/${item.variant.product.id}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-surface-subtle/60 px-3 py-2.5 transition-colors hover:border-brand/40 hover:bg-surface"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-foreground">
                          {item.variant.product.name}
                        </p>
                        <p className="truncate font-mono text-[11px] text-muted-foreground">
                          {item.variant.sku}
                        </p>
                      </div>
                      <Badge
                        variant={item.isOutOfStock ? "danger" : "warning"}
                        className="shrink-0 font-mono"
                      >
                        {item.availableQuantity} left
                      </Badge>
                    </Link>
                  ))}
                </div>
              )
            ) : productsQuery.isLoading ? (
              <div className="space-y-2.5">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <Skeleton key={idx} className="h-14 w-full rounded-xl" />
                ))}
              </div>
            ) : productsQuery.isError ? (
              <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
                <AlertTriangle className="h-6 w-6 text-red-500" />
                <p className="text-xs text-muted-foreground">
                  Unable to load catalog products
                </p>
              </div>
            ) : products.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground">
                No catalog products yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {products.map((product) => {
                  const staticImages = product.images.filter(
                    (i) => i.mediaType !== "VIDEO",
                  );
                  const thumb =
                    staticImages.find((i) => i.isPrimary) ?? staticImages[0];
                  return (
                    <Link
                      key={product.id}
                      href={`/admin/products/${product.id}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-surface-subtle/60 px-3 py-2 transition-colors hover:border-brand/40 hover:bg-surface"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        {thumb ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={thumb.url}
                            alt={thumb.altText ?? product.name}
                            className="h-9 w-9 shrink-0 rounded-lg border border-border bg-white object-cover"
                          />
                        ) : (
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-slate-400">
                            <Package className="h-4 w-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-foreground">
                            {product.name}
                          </p>
                          <p className="truncate text-[11px] text-muted-foreground">
                            {product.category?.name ?? "Uncategorized"} ·{" "}
                            {formatBdt(product.minPrice)}
                          </p>
                        </div>
                      </div>
                      <Badge variant={getStatusBadgeVariant(product.status)}>
                        {product.status}
                      </Badge>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
