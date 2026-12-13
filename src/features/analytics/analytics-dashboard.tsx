"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Banknote,
  BarChart3,
  MapPin,
  Percent,
  Plus,
  Receipt,
  ShoppingBag,
  Target,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { useEffect, useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { CopyButton } from "@/components/shared/copy-button";
import { TableEmptyState, TableErrorState } from "@/components/shared/data-state";
import { SearchInput } from "@/components/shared/search-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { AnalyticsPageSkeleton, TableRowsSkeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { FinancialBreakdownCharts } from "@/features/analytics/financial-breakdown-charts";
import { RevenueProfitChart } from "@/features/analytics/revenue-profit-chart";
import { formatDateTime } from "@/features/orders/order-badges";
import { ApiClientError } from "@/lib/api-client";
import { formatBdt } from "@/lib/utils";
import { GrowthIntelligencePanel } from "@/features/analytics/growth-intelligence-panel";
import {
  fetchFinancialAnalytics,
  fetchGrowthAnalytics,
} from "@/services/analytics.service";
import {
  createAdminExpense,
  deleteAdminExpense,
  fetchAdminExpenses,
} from "@/services/expenses.service";
import type { ExpenseCategory } from "@/types/api";

const RANGES: Array<{ key: "7d" | "30d" | "90d" | "all"; label: string }> = [
  { key: "7d", label: "Last 7 Days" },
  { key: "30d", label: "Last 30 Days" },
  { key: "90d", label: "Last 90 Days" },
  { key: "all", label: "All Time" },
];

const EXPENSE_LABELS: Record<ExpenseCategory, string> = {
  MARKETING: "Facebook / Google Ads",
  PACKAGING: "Packaging & Stickers",
  COURIER_LOSS: "Courier / Return Loss",
  SALARY: "Staff Salary",
  RENT: "Office / Warehouse Rent",
  UTILITIES: "Utilities & Internet",
  OTHER: "Other Expense",
};

export function AnalyticsDashboard() {
  const queryClient = useQueryClient();
  const [range, setRange] = useState<"7d" | "30d" | "90d" | "all">("30d");

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [expTitle, setExpTitle] = useState("");
  const [expCategory, setExpCategory] = useState<ExpenseCategory>("MARKETING");
  const [expAmount, setExpAmount] = useState("");
  const [expDate, setExpDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [expNote, setExpNote] = useState("");
  const [savingExp, setSavingExp] = useState(false);
  const [expError, setExpError] = useState<string | null>(null);
  const [deletingExpId, setDeletingExpId] = useState<string | null>(null);
  const [confirmDeleteExpId, setConfirmDeleteExpId] = useState<string | null>(
    null,
  );
  const [expListError, setExpListError] = useState<string | null>(null);
  const [expSearchInput, setExpSearchInput] = useState("");
  const [expSearch, setExpSearch] = useState("");
  const [expCategoryFilter, setExpCategoryFilter] = useState<
    "ALL" | ExpenseCategory
  >("ALL");
  const [expPage, setExpPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setExpSearch(expSearchInput.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [expSearchInput]);

  const financialQuery = useQuery({
    queryKey: ["analytics-financial", range],
    queryFn: () => fetchFinancialAnalytics(range),
  });

  const growthQuery = useQuery({
    queryKey: ["analytics-growth", range],
    queryFn: () => fetchGrowthAnalytics(range),
  });

  const expensesQuery = useQuery({
    queryKey: [
      "admin-expenses",
      expPage,
      expCategoryFilter,
      expSearch,
    ],
    queryFn: () =>
      fetchAdminExpenses({
        page: expPage,
        limit: 15,
        category:
          expCategoryFilter === "ALL" ? undefined : expCategoryFilter,
        search: expSearch || undefined,
      }),
  });

  const data = financialQuery.data;
  const summary = data?.summary;
  const expenses = expensesQuery.data?.items ?? [];
  const expensesMeta = expensesQuery.data?.meta;

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingExp(true);
    setExpError(null);
    try {
      await createAdminExpense({
        title: expTitle.trim(),
        category: expCategory,
        amount: Number(expAmount),
        incurredAt: expDate ? new Date(expDate).toISOString() : undefined,
        note: expNote.trim() || null,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-expenses"] }),
        queryClient.invalidateQueries({ queryKey: ["analytics-financial"] }),
        queryClient.invalidateQueries({ queryKey: ["analytics-growth"] }),
      ]);
      setExpTitle("");
      setExpAmount("");
      setExpNote("");
      setExpenseModalOpen(false);
    } catch (err) {
      setExpError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to record expense.",
      );
    } finally {
      setSavingExp(false);
    }
  };

  const handleDeleteExpense = async (id: string) => {
    setDeletingExpId(id);
    setExpListError(null);
    try {
      await deleteAdminExpense(id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-expenses"] }),
        queryClient.invalidateQueries({ queryKey: ["analytics-financial"] }),
        queryClient.invalidateQueries({ queryKey: ["analytics-growth"] }),
      ]);
      setConfirmDeleteExpId(null);
    } catch (err) {
      setExpListError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to delete expense record.",
      );
      setConfirmDeleteExpId(null);
    } finally {
      setDeletingExpId(null);
    }
  };

  return (
    <div className="w-full space-y-6">
      <div className="sticky top-[72px] z-20 flex flex-col gap-3 rounded-2xl border border-border/90 bg-surface/92 px-4 py-3.5 shadow-[0_8px_24px_-14px_rgba(12,14,20,0.14)] backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
            Profit, ROAS &amp; Financial Reports
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Gross sales, COGS-backed gross margin, operating/ad expenses, and true Net Profit (BDT).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1 rounded-xl border border-border bg-surface-subtle p-1">
            {RANGES.map((r) => (
              <Button
                key={r.key}
                size="sm"
                variant={range === r.key ? "default" : "ghost"}
                onClick={() => setRange(r.key)}
              >
                {r.label}
              </Button>
            ))}
          </div>
          <Button onClick={() => setExpenseModalOpen(true)}>
            <Plus className="h-4 w-4" />
            <span>Record Expense</span>
          </Button>
        </div>
      </div>

      {financialQuery.isError ? (
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-sm font-semibold text-red-600">
              {financialQuery.error instanceof ApiClientError
                ? financialQuery.error.message
                : "Unable to load financial reports (Admin access required)."}
            </p>
          </CardContent>
        </Card>
      ) : financialQuery.isLoading || !summary || !data ? (
        <AnalyticsPageSkeleton />
      ) : (
        <>
          {summary.uncostedUnits > 0 && (
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <span className="font-semibold">
                  Cost Price Missing on {summary.uncostedUnits} Sold Unit(s):
                </span>{" "}
                COGS coverage is {summary.costCoveragePercent}%. Fill in{" "}
                <span className="font-mono">costPrice</span> on all variants so profit margins are 100% accurate.
              </div>
            </div>
          )}

          {/* Row 1: Revenue, Gross Profit, Expenses, True Net Profit */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="transition-all duration-150 hover:-translate-y-0.5 hover:border-brand/35">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Gross Sales (GMV)
                </CardTitle>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <Banknote className="h-4 w-4" />
                </div>
              </CardHeader>
              <CardContent className="space-y-1">
                <div className="font-mono text-2xl font-bold tabular-nums text-foreground">
                  {formatBdt(summary.grossSales)}
                </div>
                <p className="text-xs text-muted-foreground">
                  Collected: {formatBdt(summary.collectedRevenue)} · AOV:{" "}
                  {formatBdt(summary.averageOrderValue)}
                </p>
              </CardContent>
            </Card>

            <Card className="transition-all duration-150 hover:-translate-y-0.5 hover:border-emerald-300">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Gross Profit (Pre-Ops)
                </CardTitle>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <TrendingUp className="h-4 w-4" />
                </div>
              </CardHeader>
              <CardContent className="space-y-1">
                <div className="font-mono text-2xl font-bold tabular-nums text-emerald-700">
                  {formatBdt(summary.estimatedGrossProfit)}
                </div>
                <p className="text-xs text-muted-foreground">
                  Margin: {summary.grossMarginPercent}% · COGS:{" "}
                  {formatBdt(summary.cogs)}
                </p>
              </CardContent>
            </Card>

            <Card className="transition-all duration-150 hover:-translate-y-0.5 hover:border-amber-300">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Expenses &amp; Ad Spend
                </CardTitle>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <Receipt className="h-4 w-4" />
                </div>
              </CardHeader>
              <CardContent className="space-y-1">
                <div className="font-mono text-2xl font-bold tabular-nums text-foreground">
                  {formatBdt(summary.totalExpenses)}
                </div>
                <p className="text-xs text-muted-foreground">
                  Ads: {formatBdt(summary.marketingExpenses)} ·{" "}
                  {summary.marketingRoas
                    ? `ROAS ${summary.marketingRoas}x`
                    : "ROAS —"}
                </p>
              </CardContent>
            </Card>

            <Card className="border-brand-border bg-gradient-to-br from-brand-soft/60 to-surface transition-all duration-150 hover:-translate-y-0.5 hover:border-brand/50">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-semibold uppercase tracking-wider text-brand">
                  True Net Profit
                </CardTitle>
                <Target className="h-4 w-4 text-brand" />
              </CardHeader>
              <CardContent className="space-y-1">
                <div
                  className={`font-mono text-2xl font-bold ${
                    Number(summary.estimatedNetProfit) >= 0
                      ? "text-emerald-700"
                      : "text-red-600"
                  }`}
                >
                  {formatBdt(summary.estimatedNetProfit)}
                </div>
                <p className="text-xs text-muted-foreground">
                  Net Margin: {summary.netMarginPercent}% ·{" "}
                  {summary.activeOrderCount} active orders
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Secondary Status Strip */}
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-xs text-muted-foreground">Promo Discounts</p>
                  <p className="font-mono text-lg font-bold">
                    {formatBdt(summary.discountTotal)}
                  </p>
                </div>
                <Percent className="h-4 w-4 text-brand" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-xs text-muted-foreground">Delivery Billed</p>
                  <p className="font-mono text-lg font-bold">
                    {formatBdt(summary.deliveryRevenue)}
                  </p>
                </div>
                <MapPin className="h-4 w-4 text-brand" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-xs text-muted-foreground">
                    Cancelled / Returned / Refunded
                  </p>
                  <p className="font-mono text-lg font-bold">
                    {summary.cancelledOrderCount} / {summary.returnedOrderCount}{" "}
                    / {summary.refundedOrderCount}
                  </p>
                </div>
                <ShoppingBag className="h-4 w-4 text-slate-600" />
              </CardContent>
            </Card>
          </div>

          {/* P&L Margin Waterfall Summary Strip */}
          <Card className="border-border/90 bg-gradient-to-r from-surface via-surface-subtle/60 to-surface">
            <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
              <div className="rounded-xl border border-border/70 bg-surface px-3.5 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  1. Gross Sales
                </p>
                <p className="mt-1 font-mono text-sm font-bold text-foreground">
                  {formatBdt(summary.grossSales)}
                </p>
              </div>
              <div className="rounded-xl border border-border/70 bg-surface px-3.5 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  2. − Discounts
                </p>
                <p className="mt-1 font-mono text-sm font-bold text-amber-700">
                  -{formatBdt(summary.discountTotal)}
                </p>
              </div>
              <div className="rounded-xl border border-border/70 bg-surface px-3.5 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  3. − Product COGS
                </p>
                <p className="mt-1 font-mono text-sm font-bold text-slate-700">
                  -{formatBdt(summary.cogs)}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  4. = Gross Profit
                </p>
                <p className="mt-1 font-mono text-sm font-bold text-emerald-700">
                  {formatBdt(summary.estimatedGrossProfit)}
                </p>
              </div>
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-rose-700">
                  5. − Expenses &amp; Ads
                </p>
                <p className="mt-1 font-mono text-sm font-bold text-rose-600">
                  -{formatBdt(summary.totalExpenses)}
                </p>
              </div>
              <div className="rounded-xl border border-brand-border bg-brand-soft/60 px-3.5 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-brand">
                  6. = Net Profit
                </p>
                <p
                  className={`mt-1 font-mono text-sm font-bold ${
                    Number(summary.estimatedNetProfit) >= 0
                      ? "text-emerald-700"
                      : "text-red-600"
                  }`}
                >
                  {formatBdt(summary.estimatedNetProfit)}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Interactive Revenue vs Gross Profit Chart (Primary Visual) */}
          <RevenueProfitChart series={data.dailySeries} />

          {/* Financial Charts: Payment Method Donut, Delivery Zone Split & Expense Categories */}
          <FinancialBreakdownCharts
            data={data}
            expenseLabels={EXPENSE_LABELS}
          />

          {/* Top Selling SKUs */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <BarChart3 className="h-4 w-4 text-brand" />
                <span>Top Performing SKUs</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.topVariants.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No sales recorded in the selected window yet.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product / Variant</TableHead>
                      <TableHead>SKU</TableHead>
                      <TableHead>Units Sold</TableHead>
                      <TableHead>Revenue</TableHead>
                      <TableHead>COGS</TableHead>
                      <TableHead className="text-right">Gross Profit</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.topVariants.map((v) => (
                      <TableRow key={v.sku}>
                        <TableCell>
                          <p className="font-medium text-foreground">
                            {v.productName}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {v.variantName}
                          </p>
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          <div className="inline-flex items-center gap-1">
                            <span>{v.sku}</span>
                            <CopyButton value={v.sku} iconOnly />
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="neutral">{v.unitsSold}</Badge>
                        </TableCell>
                        <TableCell className="font-mono">
                          {formatBdt(v.revenue)}
                        </TableCell>
                        <TableCell className="font-mono text-muted-foreground">
                          {formatBdt(v.cogs)}
                        </TableCell>
                        <TableCell className="text-right font-mono font-semibold text-emerald-700">
                          {formatBdt(v.grossProfit)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {/* Business Expenses Ledger */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <Receipt className="h-4 w-4 text-brand" />
                <span>Ad Spend &amp; Operating Expense Ledger</span>
              </CardTitle>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setExpenseModalOpen(true)}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Entry</span>
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Expense Search & Category Filter */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <SearchInput
                  containerClassName="w-full max-w-sm"
                  value={expSearchInput}
                  onChange={(val) => {
                    setExpSearchInput(val);
                    setExpPage(1);
                  }}
                  onClear={() => {
                    setExpSearch("");
                    setExpPage(1);
                  }}
                  placeholder="Search expense title or note..."
                />
                <div className="w-full sm:w-56">
                  <Select
                    value={expCategoryFilter}
                    onChange={(e) => {
                      setExpCategoryFilter(
                        e.target.value as "ALL" | ExpenseCategory,
                      );
                      setExpPage(1);
                    }}
                  >
                    <option value="ALL">All Expense Categories</option>
                    {Object.entries(EXPENSE_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              {expListError && (
                <p className="mb-3 text-xs font-medium text-red-600">
                  {expListError}
                </p>
              )}
              {expensesQuery.isLoading ? (
                <TableRowsSkeleton rows={4} cols={5} />
              ) : expensesQuery.isError ? (
                <TableErrorState
                  message="Unable to load business expense records."
                  onRetry={() => expensesQuery.refetch()}
                  retrying={expensesQuery.isFetching}
                />
              ) : expenses.length === 0 ? (
                <TableEmptyState
                  icon={<Receipt className="h-5 w-5" />}
                  title="No matching expenses found"
                  description="Add Facebook ad spend, packaging, or rent costs to track true Net Profit."
                  hasFilters={Boolean(expSearch || expCategoryFilter !== "ALL")}
                  onResetFilters={() => {
                    setExpSearchInput("");
                    setExpSearch("");
                    setExpCategoryFilter("ALL");
                    setExpPage(1);
                  }}
                />
              ) : (
                <>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Title</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {expenses.map((exp) => (
                        <TableRow key={exp.id}>
                          <TableCell>
                            <p className="font-medium text-foreground">
                              {exp.title}
                            </p>
                            {exp.note && (
                              <p className="text-xs text-muted-foreground">
                                {exp.note}
                              </p>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant="neutral">
                              {EXPENSE_LABELS[exp.category]}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {formatDateTime(exp.incurredAt)}
                          </TableCell>
                          <TableCell className="font-mono font-semibold text-red-600">
                            -{formatBdt(exp.amount)}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={deletingExpId === exp.id}
                              onClick={() => setConfirmDeleteExpId(exp.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-red-600" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>

                  {expensesMeta && expensesMeta.totalPages > 1 && (
                    <div className="flex items-center justify-between border-t border-border pt-4">
                      <p className="text-xs text-muted-foreground">
                        Page {expensesMeta.page} of {expensesMeta.totalPages} ({expensesMeta.total} entries)
                      </p>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={expPage <= 1}
                          onClick={() => setExpPage((p) => Math.max(1, p - 1))}
                        >
                          Previous
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={expPage >= expensesMeta.totalPages}
                          onClick={() => setExpPage((p) => p + 1)}
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          {/* Growth Velocity, Customer Cohorts, Marketing Attribution & Dead Stock */}
          <GrowthIntelligencePanel
            growth={growthQuery.data}
            isLoading={growthQuery.isLoading}
          />

          {/* Daily Trend Table */}
          {data.dailySeries.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Daily Revenue &amp; Profit Ledger
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Active Orders</TableHead>
                      <TableHead>Gross Revenue</TableHead>
                      <TableHead className="text-right">
                        Estimated Product Profit
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.dailySeries.map((day) => (
                      <TableRow key={day.date}>
                        <TableCell className="font-mono text-xs">
                          {day.date}
                        </TableCell>
                        <TableCell>{day.orders}</TableCell>
                        <TableCell className="font-mono">
                          {formatBdt(day.revenue)}
                        </TableCell>
                        <TableCell className="text-right font-mono font-semibold text-emerald-700">
                          {formatBdt(day.profit)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {/* Record Expense Modal */}
      <Dialog
        open={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        title="Record Business Expense"
        description="Track Facebook/Google Ads, packaging, courier losses, and salaries for true Net Profit calculation."
      >
        <form onSubmit={handleCreateExpense} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="expTitle">Expense Title</Label>
            <Input
              id="expTitle"
              required
              value={expTitle}
              onChange={(e) => setExpTitle(e.target.value)}
              placeholder="e.g. Meta Ads Boosting — Wireless Earbuds"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="expCat">Category</Label>
              <Select
                id="expCat"
                value={expCategory}
                onChange={(e) =>
                  setExpCategory(e.target.value as ExpenseCategory)
                }
              >
                {Object.entries(EXPENSE_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="expAmt">Amount (BDT)</Label>
              <Input
                id="expAmt"
                type="number"
                step="0.01"
                min={0.01}
                required
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                placeholder="e.g. 2500.00"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="expDate">Date</Label>
              <Input
                id="expDate"
                type="date"
                required
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="expNote">Note (optional)</Label>
              <Input
                id="expNote"
                value={expNote}
                onChange={(e) => setExpNote(e.target.value)}
                placeholder="Campaign ID / Vendor"
              />
            </div>
          </div>

          {expError && (
            <p className="text-xs font-medium text-red-600">{expError}</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setExpenseModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              loading={savingExp}
              loadingText="Saving..."
            >
              Save Expense
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(confirmDeleteExpId)}
        onClose={() => {
          if (!deletingExpId) setConfirmDeleteExpId(null);
        }}
        onConfirm={() => {
          if (confirmDeleteExpId) {
            void handleDeleteExpense(confirmDeleteExpId);
          }
        }}
        loading={Boolean(deletingExpId)}
        title="Delete Expense Record"
        description="Are you sure you want to delete this expense entry? Net profit calculations will recalculate automatically."
        confirmLabel="Delete Expense"
      />
    </div>
  );
}
