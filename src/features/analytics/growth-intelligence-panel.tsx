"use client";

import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Layers,
  Megaphone,
  PackageX,
  Repeat,
  Tag,
  TicketPercent,
  Users,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { KpiRowSkeleton, TableRowsSkeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatBdt } from "@/lib/utils";
import type { GrowthAnalyticsResponse } from "@/types/api";

interface GrowthIntelligencePanelProps {
  growth?: GrowthAnalyticsResponse;
  isLoading: boolean;
}

function DeltaPill({
  changePercent,
  invertGood,
}: {
  changePercent: string | null;
  invertGood?: boolean;
}) {
  if (changePercent === null) return null;
  const num = Number(changePercent);
  const isPositive = num > 0;
  const isNeutral = num === 0;
  const isGood = invertGood ? num < 0 : num > 0;

  if (isNeutral) {
    return (
      <span className="inline-flex items-center rounded-md border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] font-medium text-muted-foreground">
        0.0%
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
        isGood
          ? "bg-emerald-50 text-emerald-700"
          : "bg-red-50 text-red-700"
      }`}
    >
      {isPositive ? (
        <ArrowUpRight className="h-3 w-3" />
      ) : (
        <ArrowDownRight className="h-3 w-3" />
      )}
      {isPositive ? `+${changePercent}%` : `${changePercent}%`}
    </span>
  );
}

export function GrowthIntelligencePanel({
  growth,
  isLoading,
}: GrowthIntelligencePanelProps) {
  if (isLoading) {
    return (
      <div className="space-y-6">
        <KpiRowSkeleton count={4} />
        <div className="rounded-2xl border border-border/90 bg-surface">
          <TableRowsSkeleton rows={5} cols={5} />
        </div>
      </div>
    );
  }

  if (!growth) {
    return null;
  }

  const { deltas, cohorts } = growth;
  const hasPromoData =
    growth.promoPerformance.coupons.length > 0 ||
    growth.promoPerformance.offers.length > 0 ||
    growth.promoPerformance.bundles.length > 0;

  return (
    <div className="space-y-6">
      {/* Period-over-Period Growth Deltas */}
      <Card>
        <CardHeader className="flex flex-col gap-1 border-b border-border/70 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">
              Period-over-Period Growth Velocity
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Benchmarking {growth.comparisonPeriod} across revenue, orders, AOV, and return rate.
            </p>
          </div>
          <Badge variant="default">{growth.comparisonPeriod}</Badge>
        </CardHeader>
        <CardContent className="grid gap-4 pt-5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-xl border border-border bg-surface-subtle/60 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Revenue Growth
              </span>
              <DeltaPill changePercent={deltas.grossSales.changePercent} />
            </div>
            <p className="mt-1.5 font-mono text-lg font-bold text-foreground">
              {formatBdt(deltas.grossSales.current)}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Prev: {formatBdt(deltas.grossSales.previous)}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-surface-subtle/60 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Active Orders
              </span>
              <DeltaPill changePercent={deltas.orderCount.changePercent} />
            </div>
            <p className="mt-1.5 font-mono text-lg font-bold text-foreground">
              {deltas.orderCount.current}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Prev: {deltas.orderCount.previous} orders
            </p>
          </div>

          <div className="rounded-xl border border-border bg-surface-subtle/60 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                AOV Trend
              </span>
              <DeltaPill
                changePercent={deltas.averageOrderValue.changePercent}
              />
            </div>
            <p className="mt-1.5 font-mono text-lg font-bold text-foreground">
              {formatBdt(deltas.averageOrderValue.current)}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Prev: {formatBdt(deltas.averageOrderValue.previous)}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-surface-subtle/60 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Gross Profit
              </span>
              <DeltaPill changePercent={deltas.grossProfit.changePercent} />
            </div>
            <p className="mt-1.5 font-mono text-lg font-bold text-emerald-700">
              {formatBdt(deltas.grossProfit.current)}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Prev: {formatBdt(deltas.grossProfit.previous)}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-surface-subtle/60 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Cancel / Return
              </span>
              <DeltaPill
                changePercent={deltas.cancelReturnRate.deltaPoints}
                invertGood
              />
            </div>
            <p className="mt-1.5 font-mono text-lg font-bold text-foreground">
              {deltas.cancelReturnRate.currentPercent}%
            </p>
            <p className="text-[11px] text-muted-foreground">
              Prev: {deltas.cancelReturnRate.previousPercent}%
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Customer Cohorts, Repeat Buyers & CAC */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              New vs Returning Buyers
            </CardTitle>
            <Users className="h-4 w-4 text-brand" />
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="font-mono text-xl font-bold text-foreground">
              {cohorts.newCustomersCount} New · {cohorts.returningCustomersCount} Repeat
            </div>
            <p className="text-xs text-muted-foreground">
              New rev {formatBdt(cohorts.newCustomerRevenue)} · Repeat rev{" "}
              {formatBdt(cohorts.returningCustomerRevenue)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Repeat Purchase Rate
            </CardTitle>
            <Repeat className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="font-mono text-xl font-bold text-emerald-700">
              {cohorts.repeatPurchaseRatePercent}%
            </div>
            <p className="text-xs text-muted-foreground">
              Share of active buyers with 2+ lifetime orders
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Acquisition Cost (CAC)
            </CardTitle>
            <Megaphone className="h-4 w-4 text-brand" />
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="font-mono text-xl font-bold text-foreground">
              {cohorts.cac ? formatBdt(cohorts.cac) : "N/A"}
            </div>
            <p className="text-xs text-muted-foreground">
              Ad spend {formatBdt(cohorts.marketingSpend)} /{" "}
              {cohorts.newCustomersCount} new buyers
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Avg Buyer LTV
            </CardTitle>
            <Tag className="h-4 w-4 text-zinc-500" />
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="font-mono text-xl font-bold text-foreground">
              {formatBdt(cohorts.averageCustomerLtv)}
            </div>
            <p className="text-xs text-muted-foreground">
              Lifetime spend of active window buyers
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Marketing Attribution (UTM Campaigns) & Category Breakdown */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Megaphone className="h-4 w-4 text-brand" />
              <span>UTM Marketing Attribution</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {growth.utmAttribution.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No attributed orders in this window yet. Checkout automatically captures{" "}
                <span className="font-mono">utmSource</span> &amp;{" "}
                <span className="font-mono">utmCampaign</span>.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Source / Campaign</TableHead>
                    <TableHead>Orders</TableHead>
                    <TableHead>Quality</TableHead>
                    <TableHead className="text-right">Sales / Profit</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {growth.utmAttribution.map((row) => (
                    <TableRow key={`${row.source}-${row.campaign}`}>
                      <TableCell>
                        <p className="font-medium text-foreground">
                          {row.source}
                        </p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          {row.campaign}
                        </p>
                      </TableCell>
                      <TableCell className="text-xs">
                        {row.orders}{" "}
                        {row.cancelledOrReturned > 0 && (
                          <span className="text-red-600">
                            (-{row.cancelledOrReturned})
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            Number(row.completionRatePercent) >= 85
                              ? "success"
                              : "warning"
                          }
                        >
                          {row.completionRatePercent}%
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs">
                        <div className="font-semibold text-foreground">
                          {formatBdt(row.grossSales)}
                        </div>
                        <div className="text-emerald-700">
                          +{formatBdt(row.estimatedGrossProfit)}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Layers className="h-4 w-4 text-brand" />
              <span>Top Categories &amp; Brands</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {growth.categoryPerformance.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No category revenue recorded in this period.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="space-y-2.5">
                  {(() => {
                    const maxCatRev = Math.max(
                      1,
                      ...growth.categoryPerformance.map(
                        (c) => Number(c.revenue) || 0,
                      ),
                    );
                    return growth.categoryPerformance.map((c) => {
                      const pct = Math.max(
                        6,
                        Math.round(((Number(c.revenue) || 0) / maxCatRev) * 100),
                      );
                      return (
                        <div key={c.name} className="space-y-1 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-foreground">
                              {c.name}{" "}
                              <span className="text-[11px] text-muted-foreground">
                                ({c.unitsSold} units)
                              </span>
                            </span>
                            <span className="font-mono font-semibold text-foreground">
                              {formatBdt(c.revenue)} ·{" "}
                              <span className="text-emerald-700">
                                {c.marginPercent}%
                              </span>
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                            <div
                              style={{ width: `${pct}%` }}
                              className="h-full rounded-full bg-brand transition-all"
                            />
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            )}

            {growth.brandPerformance.length > 0 && (
              <div className="space-y-2 border-t border-border pt-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Brand Revenue Split
                </p>
                <div className="flex flex-wrap gap-2">
                  {growth.brandPerformance.map((b) => (
                    <div
                      key={b.name}
                      className="rounded-lg border border-border bg-surface-subtle px-2.5 py-1.5 text-xs"
                    >
                      <span className="font-semibold text-foreground">
                        {b.name}
                      </span>{" "}
                      · <span className="font-mono">{formatBdt(b.revenue)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Promo ROI Leaderboard (Coupons, Offers & Bundles) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <TicketPercent className="h-4 w-4 text-brand" />
            <span>Promotions ROI Leaderboard (Coupons, Offers &amp; Bundles)</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!hasPromoData ? (
            <p className="text-sm text-muted-foreground">
              No coupon codes, auto offers, or bundle discounts redeemed in this window.
            </p>
          ) : (
            <div className="grid gap-4 lg:grid-cols-3">
              {[
                { title: "Coupons", rows: growth.promoPerformance.coupons },
                { title: "Auto Offers", rows: growth.promoPerformance.offers },
                {
                  title: "Product Bundles",
                  rows: growth.promoPerformance.bundles,
                },
              ].map((group) => (
                <div
                  key={group.title}
                  className="rounded-xl border border-border bg-surface-subtle/50 p-3.5"
                >
                  <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {group.title}
                  </p>
                  {group.rows.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No activity in range
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {group.rows.map((r) => (
                        <div
                          key={r.label}
                          className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-2.5 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-foreground">
                              {r.label}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {r.uses} order(s) · -{formatBdt(r.discountGiven)}{" "}
                              disc
                            </p>
                          </div>
                          <span className="shrink-0 font-mono font-semibold text-emerald-700">
                            {formatBdt(r.grossSales)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Slow-Moving / Dead Stock Capital Alert */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <PackageX className="h-4 w-4 text-amber-600" />
              <span>Slow-Moving / Dead Stock (0 Sales in Last 30 Days)</span>
            </CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              In-stock active variants with zero orders over the last 30 days — consider putting these into a Flash Sale or Bundle.
            </p>
          </div>
          {growth.deadStock.length > 0 && (
            <Badge variant="warning">
              <AlertTriangle className="mr-1 h-3 w-3" />
              {growth.deadStock.length} Slow SKUs
            </Badge>
          )}
        </CardHeader>
        <CardContent>
          {growth.deadStock.length === 0 ? (
            <p className="text-sm text-emerald-700">
              All active in-stock variants recorded sales within the last 30 days!
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product / SKU</TableHead>
                  <TableHead>Available Stock</TableHead>
                  <TableHead>Unit Cost/Price</TableHead>
                  <TableHead>Lifetime Sales</TableHead>
                  <TableHead className="text-right">
                    Tied-Up Capital
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {growth.deadStock.map((item) => (
                  <TableRow key={item.variantId}>
                    <TableCell>
                      <p className="font-medium text-foreground">
                        {item.productName} ({item.variantName})
                      </p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {item.sku}
                      </p>
                    </TableCell>
                    <TableCell className="font-semibold">
                      {item.availableStock}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {formatBdt(item.unitValue)}
                    </TableCell>
                    <TableCell>{item.totalHistoricalSales}</TableCell>
                    <TableCell className="text-right font-mono font-semibold text-amber-700">
                      {formatBdt(item.capitalTiedUp)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
