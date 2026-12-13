"use client";

import { Coins, MapPin, PieChart } from "lucide-react";
import { useState } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatBdt } from "@/lib/utils";
import type { ExpenseCategory, FinancialAnalyticsResponse } from "@/types/api";

interface FinancialBreakdownChartsProps {
  data: FinancialAnalyticsResponse;
  expenseLabels: Record<ExpenseCategory, string>;
}

const PAYMENT_CONFIG = [
  { key: "COD" as const, label: "Cash on Delivery", color: "#fa5100" },
  { key: "BKASH" as const, label: "bKash Mobile", color: "#e11d48" },
  { key: "NAGAD" as const, label: "Nagad Mobile", color: "#f59e0b" },
];

const EXPENSE_COLORS: Record<ExpenseCategory, string> = {
  MARKETING: "#fa5100",
  SALARY: "#6366f1",
  RENT: "#0ea5e9",
  PACKAGING: "#10b981",
  COURIER_LOSS: "#e11d48",
  UTILITIES: "#f59e0b",
  OTHER: "#64748b",
};

export function FinancialBreakdownCharts({
  data,
  expenseLabels,
}: FinancialBreakdownChartsProps) {
  const [hoveredPayKey, setHoveredPayKey] = useState<
    "COD" | "BKASH" | "NAGAD" | null
  >(null);
  const [hoveredExpense, setHoveredExpense] =
    useState<ExpenseCategory | null>(null);

  const paymentTotal = PAYMENT_CONFIG.reduce(
    (sum, cfg) => sum + (Number(data.byPaymentMethod[cfg.key].amount) || 0),
    0,
  );
  const hasPayments = paymentTotal > 0;
  const safePayTotal = Math.max(1, paymentTotal);

  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const paymentSlices = PAYMENT_CONFIG.reduce<
    Array<{
      key: "COD" | "BKASH" | "NAGAD";
      label: string;
      color: string;
      amount: number;
      paidAmount: number;
      count: number;
      pct: number;
      collectedPct: number;
      dashLength: number;
      offset: number;
    }>
  >((acc, cfg) => {
    const row = data.byPaymentMethod[cfg.key];
    const amount = Number(row.amount) || 0;
    const paidAmount = Number(row.paidAmount) || 0;
    const pct = hasPayments ? Math.round((amount / safePayTotal) * 100) : 0;
    const collectedPct =
      amount > 0 ? Math.min(100, Math.round((paidAmount / amount) * 100)) : 0;
    const dashLength = hasPayments
      ? Math.max(0, (amount / safePayTotal) * circumference)
      : 0;
    const prevSum = acc.reduce((s, x) => s + x.dashLength, 0);
    acc.push({
      key: cfg.key,
      label: cfg.label,
      color: cfg.color,
      amount,
      paidAmount,
      count: row.count,
      pct,
      collectedPct,
      dashLength,
      offset: -prevSum,
    });
    return acc;
  }, []);

  const hoveredSlice = paymentSlices.find((s) => s.key === hoveredPayKey);

  const dhakaAmount = Number(data.byDeliveryZone.INSIDE_DHAKA.amount) || 0;
  const outsideAmount = Number(data.byDeliveryZone.OUTSIDE_DHAKA.amount) || 0;
  const zoneTotal = Math.max(1, dhakaAmount + outsideAmount);
  const dhakaPct =
    dhakaAmount + outsideAmount > 0
      ? Math.round((dhakaAmount / zoneTotal) * 100)
      : 0;
  const outsidePct =
    dhakaAmount + outsideAmount > 0 ? 100 - dhakaPct : 0;

  const expenseEntries = (
    Object.entries(data.expensesByCategory) as Array<[ExpenseCategory, string]>
  )
    .map(([category, val]) => ({
      category,
      label: expenseLabels[category] ?? category,
      amount: Number(val) || 0,
      color: EXPENSE_COLORS[category] ?? "#64748b",
    }))
    .filter((e) => e.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const maxExpense = Math.max(1, ...expenseEntries.map((e) => e.amount));
  const totalExpenseSum = expenseEntries.reduce((s, e) => s + e.amount, 0);
  const safeExpenseSum = Math.max(1, totalExpenseSum);
  const topExpense = expenseEntries[0];

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {/* 1. Payment Method Mix Donut */}
      <Card className="flex flex-col">
        <CardHeader className="flex flex-row items-center justify-between border-b border-border/60 pb-3.5">
          <CardTitle className="flex items-center gap-2 text-base">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-soft text-brand">
              <PieChart className="h-4 w-4" />
            </div>
            <span>Payment Method Mix</span>
          </CardTitle>
          <span className="font-mono text-xs font-semibold text-muted-foreground">
            {paymentSlices.reduce((s, x) => s + x.count, 0)} orders
          </span>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col justify-between gap-4 pt-5">
          <div className="flex items-center justify-center">
            <div className="relative flex h-36 w-36 items-center justify-center">
              <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="15"
                  className="text-surface-muted"
                />
                {hasPayments &&
                  paymentSlices.map((slice) =>
                    slice.dashLength > 0 ? (
                      <circle
                        key={slice.key}
                        cx="70"
                        cy="70"
                        r={radius}
                        fill="none"
                        stroke={slice.color}
                        strokeWidth={hoveredPayKey === slice.key ? 19 : 15}
                        opacity={
                          hoveredPayKey && hoveredPayKey !== slice.key ? 0.35 : 1
                        }
                        strokeDasharray={`${Math.max(1, slice.dashLength - 2)} ${circumference}`}
                        strokeDashoffset={slice.offset}
                        strokeLinecap="round"
                        className="cursor-pointer transition-all duration-150"
                        onMouseEnter={() => setHoveredPayKey(slice.key)}
                        onMouseLeave={() => setHoveredPayKey(null)}
                      />
                    ) : null,
                  )}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  {hoveredSlice ? `${hoveredSlice.key} (${hoveredSlice.pct}%)` : "Orders Mix"}
                </span>
                <span className="mt-0.5 font-mono text-sm font-bold text-foreground">
                  {hoveredSlice
                    ? formatBdt(hoveredSlice.amount)
                    : hasPayments
                      ? formatBdt(paymentTotal)
                      : "৳0"}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            {paymentSlices.map((slice) => (
              <div
                key={slice.key}
                onMouseEnter={() => setHoveredPayKey(slice.key)}
                onMouseLeave={() => setHoveredPayKey(null)}
                className={`rounded-xl border px-3 py-2 text-xs transition-all cursor-pointer ${
                  hoveredPayKey === slice.key
                    ? "border-brand/40 bg-brand-soft/40 shadow-xs"
                    : "border-border/80 bg-surface-subtle/60"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: slice.color }}
                    />
                    <span className="font-semibold text-foreground">
                      {slice.label}
                    </span>
                    <span className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
                      {slice.pct}%
                    </span>
                  </div>
                  <span className="font-mono font-bold text-foreground">
                    {formatBdt(slice.amount)}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>
                    {slice.count} orders · Paid {formatBdt(slice.paidAmount)}
                  </span>
                  <span className="font-mono">{slice.collectedPct}% collected</span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 2. Delivery Zone Split */}
      <Card className="flex flex-col">
        <CardHeader className="flex flex-row items-center justify-between border-b border-border/60 pb-3.5">
          <CardTitle className="flex items-center gap-2 text-base">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
              <MapPin className="h-4 w-4" />
            </div>
            <span>Delivery Zone Split</span>
          </CardTitle>
          <span className="font-mono text-xs font-semibold text-muted-foreground">
            {data.byDeliveryZone.INSIDE_DHAKA.count +
              data.byDeliveryZone.OUTSIDE_DHAKA.count}{" "}
            shipments
          </span>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col justify-between gap-4 pt-5">
          <div className="rounded-xl border border-border/70 bg-surface-subtle/70 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="flex items-center gap-1.5 text-brand">
                <span className="h-2 w-2 rounded-full bg-brand" />
                Inside Dhaka ({dhakaPct}%)
              </span>
              <span className="flex items-center gap-1.5 text-sky-700">
                Outside Dhaka ({outsidePct}%)
                <span className="h-2 w-2 rounded-full bg-sky-500" />
              </span>
            </div>
            <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-surface-muted p-0.5">
              {dhakaPct > 0 && (
                <div
                  style={{ width: `${dhakaPct}%` }}
                  className="h-full rounded-l-full bg-gradient-to-r from-brand to-orange-400 transition-all"
                />
              )}
              {outsidePct > 0 && (
                <div
                  style={{ width: `${outsidePct}%` }}
                  className="h-full rounded-r-full bg-gradient-to-r from-sky-500 to-indigo-500 transition-all"
                />
              )}
            </div>
            <div className="flex justify-between font-mono text-[11px] text-muted-foreground">
              <span>{formatBdt(dhakaAmount)}</span>
              <span>{formatBdt(outsideAmount)}</span>
            </div>
          </div>

          <div className="space-y-3">
            {[
              {
                label: "Inside Dhaka Metro",
                count: data.byDeliveryZone.INSIDE_DHAKA.count,
                amount: dhakaAmount,
                pct: dhakaPct,
                barColor: "bg-brand",
                pillClass: "bg-brand-soft text-brand",
              },
              {
                label: "Outside Dhaka Nationwide",
                count: data.byDeliveryZone.OUTSIDE_DHAKA.count,
                amount: outsideAmount,
                pct: outsidePct,
                barColor: "bg-sky-500",
                pillClass: "bg-sky-50 text-sky-700",
              },
            ].map((z) => {
              const aov = z.count > 0 ? z.amount / z.count : 0;
              return (
                <div
                  key={z.label}
                  className="space-y-2 rounded-xl border border-border/80 bg-surface-subtle/60 p-3.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-foreground">{z.label}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold ${z.pillClass}`}
                        >
                          {z.count} orders
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          AOV {formatBdt(aov)}
                        </span>
                      </div>
                    </div>
                    <span className="font-mono text-sm font-bold text-foreground">
                      {formatBdt(z.amount)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                    <div
                      style={{ width: `${z.pct}%` }}
                      className={`h-full rounded-full ${z.barColor} transition-all`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* 3. Operating Expense Breakdown */}
      <Card className="flex flex-col">
        <CardHeader className="flex flex-row items-center justify-between border-b border-border/60 pb-3.5">
          <CardTitle className="flex items-center gap-2 text-base">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <Coins className="h-4 w-4" />
            </div>
            <span>Cost &amp; Expense Breakdown</span>
          </CardTitle>
          {totalExpenseSum > 0 && (
            <span className="font-mono text-xs font-bold text-rose-600">
              {formatBdt(totalExpenseSum)}
            </span>
          )}
        </CardHeader>
        <CardContent className="flex flex-1 flex-col justify-between gap-4 pt-5">
          {expenseEntries.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
              Record marketing ad spend, packaging, or courier losses to visualize expense share.
            </div>
          ) : (
            <>
              {/* Stacked Multi-Color Expense Bar + Top Driver */}
              <div className="space-y-2.5 rounded-xl border border-border/70 bg-surface-subtle/70 p-3.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-muted-foreground">Top Cost Driver</span>
                  {topExpense && (
                    <span className="font-semibold text-foreground">
                      {topExpense.label} (
                      {Math.round((topExpense.amount / safeExpenseSum) * 100)}%)
                    </span>
                  )}
                </div>
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-surface-muted p-0.5 gap-0.5">
                  {expenseEntries.map((entry) => {
                    const share = (entry.amount / safeExpenseSum) * 100;
                    return (
                      <div
                        key={entry.category}
                        style={{
                          width: `${Math.max(4, share)}%`,
                          backgroundColor: entry.color,
                          opacity:
                            hoveredExpense && hoveredExpense !== entry.category
                              ? 0.35
                              : 1,
                        }}
                        onMouseEnter={() => setHoveredExpense(entry.category)}
                        onMouseLeave={() => setHoveredExpense(null)}
                        className="h-full rounded-full transition-opacity cursor-pointer"
                        title={`${entry.label}: ${formatBdt(entry.amount)}`}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                {expenseEntries.map((entry) => {
                  const widthPct = Math.max(
                    6,
                    Math.round((entry.amount / maxExpense) * 100),
                  );
                  const sharePct = Math.round(
                    (entry.amount / safeExpenseSum) * 100,
                  );
                  const isActive = hoveredExpense === entry.category;
                  return (
                    <div
                      key={entry.category}
                      onMouseEnter={() => setHoveredExpense(entry.category)}
                      onMouseLeave={() => setHoveredExpense(null)}
                      className={`space-y-1.5 rounded-xl px-2.5 py-1.5 text-xs transition-colors cursor-pointer ${
                        isActive ? "bg-surface-muted/70" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 truncate font-medium text-foreground">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: entry.color }}
                          />
                          <span className="truncate">{entry.label}</span>
                          <span className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
                            {sharePct}%
                          </span>
                        </span>
                        <span className="font-mono font-bold text-foreground">
                          {formatBdt(entry.amount)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                        <div
                          style={{
                            width: `${widthPct}%`,
                            backgroundColor: entry.color,
                          }}
                          className="h-full rounded-full transition-all"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
