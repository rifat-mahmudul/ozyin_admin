"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowDownUp,
  Boxes,
  ChevronLeft,
  ChevronRight,
  History,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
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
import { ApiClientError } from "@/lib/api-client";
import { formatBdt } from "@/lib/utils";
import {
  adjustInventory,
  fetchInventory,
  fetchInventoryAlerts,
  fetchInventoryMovements,
  updateInventorySettings,
} from "@/services/inventory.service";
import type { InventoryMovementType, InventoryRecord } from "@/types/api";

const adjustSchema = z.object({
  type: z.enum(["RESTOCK", "MANUAL_ADJUSTMENT", "RETURN_RESTOCK"]),
  quantityDelta: z
    .number()
    .int("Must be a whole number")
    .refine((v) => v !== 0, "Quantity change cannot be 0"),
  reason: z.string().trim().min(2, "Reason is required").max(500),
});

type AdjustFormValues = z.infer<typeof adjustSchema>;

const settingsSchema = z.object({
  lowStockThreshold: z.number().int().min(0).max(100000),
  trackInventory: z.boolean(),
  allowBackorder: z.boolean(),
});

type SettingsFormValues = z.infer<typeof settingsSchema>;

export function InventoryManager() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"stock" | "movements">("stock");
  const [page, setPage] = useState(1);
  const [movPage, setMovPage] = useState(1);
  const [search, setSearch] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [outOfStockOnly, setOutOfStockOnly] = useState(false);
  const [movementTypeFilter, setMovementTypeFilter] = useState<
    InventoryMovementType | ""
  >("");

  const [adjustTarget, setAdjustTarget] = useState<InventoryRecord | null>(
    null,
  );
  const [settingsTarget, setSettingsTarget] = useState<InventoryRecord | null>(
    null,
  );
  const [modalError, setModalError] = useState<string | null>(null);

  const alertsQuery = useQuery({
    queryKey: ["admin", "inventory", "alerts"],
    queryFn: fetchInventoryAlerts,
  });

  const inventoryQuery = useQuery({
    queryKey: [
      "admin",
      "inventory",
      "list",
      { page, search, lowStockOnly, outOfStockOnly },
    ],
    queryFn: () =>
      fetchInventory({
        page,
        limit: 15,
        search: search.trim() || undefined,
        lowStockOnly,
        outOfStockOnly,
      }),
    enabled: activeTab === "stock",
  });

  const movementsQuery = useQuery({
    queryKey: [
      "admin",
      "inventory",
      "movements",
      { movPage, movementTypeFilter },
    ],
    queryFn: () =>
      fetchInventoryMovements({
        page: movPage,
        limit: 20,
        type: movementTypeFilter || undefined,
      }),
    enabled: activeTab === "movements",
  });

  const adjustForm = useForm<AdjustFormValues>({
    resolver: zodResolver(adjustSchema),
    defaultValues: {
      type: "RESTOCK",
      quantityDelta: 1,
      reason: "",
    },
  });

  const settingsForm = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      lowStockThreshold: 5,
      trackInventory: true,
      allowBackorder: false,
    },
  });

  const invalidateInventory = async () => {
    await queryClient.invalidateQueries({ queryKey: ["admin", "inventory"] });
    await queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
    await queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
  };

  const openAdjustModal = (item: InventoryRecord) => {
    setModalError(null);
    setAdjustTarget(item);
    adjustForm.reset({
      type: "RESTOCK",
      quantityDelta: 1,
      reason: "",
    });
  };

  const openSettingsModal = (item: InventoryRecord) => {
    setModalError(null);
    setSettingsTarget(item);
    settingsForm.reset({
      lowStockThreshold: item.lowStockThreshold,
      trackInventory: item.trackInventory,
      allowBackorder: item.allowBackorder,
    });
  };

  const handleAdjustSubmit = async (values: AdjustFormValues) => {
    if (!adjustTarget) return;
    setModalError(null);
    try {
      await adjustInventory(adjustTarget.variantId, values);
      await invalidateInventory();
      setAdjustTarget(null);
    } catch (error) {
      setModalError(
        error instanceof ApiClientError
          ? error.message
          : "Failed to adjust inventory.",
      );
    }
  };

  const handleSettingsSubmit = async (values: SettingsFormValues) => {
    if (!settingsTarget) return;
    setModalError(null);
    try {
      await updateInventorySettings(settingsTarget.variantId, values);
      await invalidateInventory();
      setSettingsTarget(null);
    } catch (error) {
      setModalError(
        error instanceof ApiClientError
          ? error.message
          : "Failed to update settings.",
      );
    }
  };

  const summary = alertsQuery.data?.summary;
  const items = inventoryQuery.data?.items ?? [];
  const meta = inventoryQuery.data?.meta;
  const movements = movementsQuery.data?.items ?? [];
  const movMeta = movementsQuery.data?.meta;

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Inventory &amp; Stock Control
          </h1>
          <p className="text-sm text-muted-foreground">
            Track variant-level stock, supplier backorders, low-stock alerts,
            and immutable movement logs.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-border bg-surface p-1">
          <button
            type="button"
            onClick={() => setActiveTab("stock")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "stock"
                ? "bg-brand text-white"
                : "text-zinc-600 hover:text-foreground"
            }`}
          >
            <Boxes className="h-3.5 w-3.5" />
            Stock Levels
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("movements")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "movements"
                ? "bg-brand text-white"
                : "text-zinc-600 hover:text-foreground"
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Movement History
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Total Variant SKUs
            </CardTitle>
          </CardHeader>
          <CardContent>
            {alertsQuery.isLoading ? (
              <Skeleton className="h-7 w-14" />
            ) : (
              <div className="font-mono text-2xl font-semibold">
                {summary?.totalSkus ?? 0}
              </div>
            )}
            <p className="mt-1 text-xs text-muted-foreground">
              {summary?.trackedSkus ?? 0} actively tracked
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Low Stock Alerts
            </CardTitle>
          </CardHeader>
          <CardContent>
            {alertsQuery.isLoading ? (
              <Skeleton className="h-7 w-14" />
            ) : (
              <div className="flex items-center gap-2">
                <span className="font-mono text-2xl font-semibold text-amber-600">
                  {summary?.lowStockCount ?? 0}
                </span>
                {(summary?.lowStockCount ?? 0) > 0 && (
                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                )}
              </div>
            )}
            <p className="mt-1 text-xs text-muted-foreground">
              At or below variant threshold
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Out of Stock
            </CardTitle>
          </CardHeader>
          <CardContent>
            {alertsQuery.isLoading ? (
              <Skeleton className="h-7 w-14" />
            ) : (
              <div className="font-mono text-2xl font-semibold text-red-600">
                {summary?.outOfStockCount ?? 0}
              </div>
            )}
            <p className="mt-1 text-xs text-muted-foreground">
              Unavailable for immediate order
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Backorder Enabled
            </CardTitle>
          </CardHeader>
          <CardContent>
            {alertsQuery.isLoading ? (
              <Skeleton className="h-7 w-14" />
            ) : (
              <div className="font-mono text-2xl font-semibold">
                {summary?.backorderEnabledCount ?? 0}
              </div>
            )}
            <p className="mt-1 text-xs text-muted-foreground">
              Supplier-sourced / flexible SKUs
            </p>
          </CardContent>
        </Card>
      </div>

      {activeTab === "stock" ? (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <Input
                placeholder="Search SKU or product..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="pl-9"
              />
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-zinc-700">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={lowStockOnly}
                  onChange={(e) => {
                    setLowStockOnly(e.target.checked);
                    setPage(1);
                  }}
                  className="h-4 w-4 accent-brand"
                />
                Low stock only
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={outOfStockOnly}
                  onChange={(e) => {
                    setOutOfStockOnly(e.target.checked);
                    setPage(1);
                  }}
                  className="h-4 w-4 accent-brand"
                />
                Out of stock only
              </label>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {inventoryQuery.isLoading ? (
              <div className="p-5">
                <TableRowsSkeleton rows={6} cols={6} />
              </div>
            ) : items.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
                <Boxes className="h-8 w-8 text-zinc-400" />
                <CardTitle>No inventory records found</CardTitle>
                <p className="text-xs text-muted-foreground">
                  Add products and variants to manage their stock levels here.
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product &amp; Variant</TableHead>
                    <TableHead>SKU / Price</TableHead>
                    <TableHead>On Hand</TableHead>
                    <TableHead>Reserved</TableHead>
                    <TableHead>Available</TableHead>
                    <TableHead>Policy</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <Link
                          href={`/admin/products/${item.variant.product.id}`}
                          className="font-medium text-foreground hover:text-brand hover:underline"
                        >
                          {item.variant.product.name}
                        </Link>
                        <div className="text-xs text-muted-foreground">
                          {item.variant.name}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="font-mono text-xs text-foreground">
                          {item.variant.sku}
                        </div>
                        <div className="font-mono text-xs text-muted-foreground">
                          {formatBdt(item.variant.price)}
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-sm">
                        {item.quantity}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {item.reservedQuantity}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-semibold">
                            {item.availableQuantity}
                          </span>
                          {item.isOutOfStock ? (
                            <Badge variant="danger">Out of stock</Badge>
                          ) : item.isLowStock ? (
                            <Badge variant="warning">Low</Badge>
                          ) : (
                            <Badge variant="success">Healthy</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          <Badge variant="neutral">
                            {item.trackInventory
                              ? `Min ${item.lowStockThreshold}`
                              : "Untracked"}
                          </Badge>
                          {item.allowBackorder && (
                            <Badge variant="default">Backorder</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => openAdjustModal(item)}
                          >
                            <ArrowDownUp className="h-3.5 w-3.5" />
                            Adjust
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => openSettingsModal(item)}
                            aria-label="Inventory settings"
                          >
                            <SlidersHorizontal className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>

          {meta && meta.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-border px-5 py-3 text-xs text-muted-foreground">
              <span>
                Page {meta.page} of {meta.totalPages} ({meta.total} variants)
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={meta.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={meta.page >= meta.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      ) : (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-base">Stock Movement Audit Log</CardTitle>
            <Select
              value={movementTypeFilter}
              onChange={(e) => {
                setMovementTypeFilter(
                  e.target.value as InventoryMovementType | "",
                );
                setMovPage(1);
              }}
              className="w-full sm:w-56"
            >
              <option value="">All movement types</option>
              <option value="RESTOCK">Restock</option>
              <option value="MANUAL_ADJUSTMENT">Manual Adjustment</option>
              <option value="ORDER_RESERVATION">Order Reservation</option>
              <option value="ORDER_RELEASE">Order Release</option>
              <option value="ORDER_FULFILLMENT">Order Fulfillment</option>
              <option value="RETURN_RESTOCK">Return Restock</option>
            </Select>
          </CardHeader>
          <CardContent className="p-0">
            {movementsQuery.isLoading ? (
              <div className="p-5">
                <TableRowsSkeleton rows={6} cols={6} />
              </div>
            ) : movements.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-muted-foreground">
                No inventory movements recorded yet.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Time</TableHead>
                    <TableHead>Product / SKU</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Change</TableHead>
                    <TableHead>Before → After</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>By</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {movements.map((mov) => (
                    <TableRow key={mov.id}>
                      <TableCell className="whitespace-nowrap font-mono text-xs text-muted-foreground">
                        {new Date(mov.createdAt).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <div className="text-sm font-medium text-foreground">
                          {mov.variant.product.name}
                        </div>
                        <div className="font-mono text-xs text-muted-foreground">
                          {mov.variant.sku}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="neutral">{mov.type}</Badge>
                      </TableCell>
                      <TableCell
                        className={`font-mono text-sm font-semibold ${
                          mov.quantityDelta > 0
                            ? "text-emerald-600"
                            : "text-red-600"
                        }`}
                      >
                        {mov.quantityDelta > 0
                          ? `+${mov.quantityDelta}`
                          : mov.quantityDelta}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {mov.previousQty} → {mov.newQty}
                      </TableCell>
                      <TableCell className="max-w-xs truncate text-xs text-zinc-600">
                        {mov.reason || "—"}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {mov.performedBy?.name ?? "System"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>

          {movMeta && movMeta.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-border px-5 py-3 text-xs text-muted-foreground">
              <span>
                Page {movMeta.page} of {movMeta.totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={movMeta.page <= 1}
                  onClick={() => setMovPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={movMeta.page >= movMeta.totalPages}
                  onClick={() => setMovPage((p) => p + 1)}
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Adjust Stock Modal */}
      <Dialog
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title="Adjust Variant Stock"
        description={
          adjustTarget
            ? `${adjustTarget.variant.product.name} — ${adjustTarget.variant.name} (${adjustTarget.variant.sku})`
            : undefined
        }
      >
        <form
          onSubmit={adjustForm.handleSubmit(handleAdjustSubmit)}
          className="space-y-4"
        >
          {modalError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {modalError}
            </div>
          )}

          {adjustTarget && (
            <div className="grid grid-cols-3 gap-2 rounded-xl bg-surface-muted/70 p-3 text-center">
              <div>
                <p className="text-[11px] text-muted-foreground">On Hand</p>
                <p className="font-mono text-sm font-semibold">
                  {adjustTarget.quantity}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Reserved</p>
                <p className="font-mono text-sm font-semibold">
                  {adjustTarget.reservedQuantity}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Available</p>
                <p className="font-mono text-sm font-semibold text-brand">
                  {adjustTarget.availableQuantity}
                </p>
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Adjustment Type</Label>
              <Select {...adjustForm.register("type")}>
                <option value="RESTOCK">Restock (+)</option>
                <option value="MANUAL_ADJUSTMENT">
                  Manual Adjustment (+/-)
                </option>
                <option value="RETURN_RESTOCK">Return Restock (+)</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Quantity Delta</Label>
              <Input
                type="number"
                className="font-mono"
                placeholder="e.g. +10 or -2"
                {...adjustForm.register("quantityDelta", {
                  setValueAs: (v) => (v === "" ? undefined : Number(v)),
                })}
              />
              {adjustForm.formState.errors.quantityDelta && (
                <p className="text-xs text-red-600">
                  {adjustForm.formState.errors.quantityDelta.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Reason (Audit Note)</Label>
            <Controller
              name="reason"
              control={adjustForm.control}
              render={({ field }) => (
                <RichTextEditor
                  compact
                  outputFormat="text"
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  placeholder="e.g. Received 10 units from Dhaka supplier..."
                />
              )}
            />
            {adjustForm.formState.errors.reason && (
              <p className="text-xs text-red-600">
                {adjustForm.formState.errors.reason.message}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAdjustTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              loading={adjustForm.formState.isSubmitting}
              loadingText="Applying..."
            >
              Apply Adjustment
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Inventory Settings Modal */}
      <Dialog
        open={Boolean(settingsTarget)}
        onClose={() => setSettingsTarget(null)}
        title="Inventory Policy Settings"
        description={
          settingsTarget ? `${settingsTarget.variant.sku}` : undefined
        }
      >
        <form
          onSubmit={settingsForm.handleSubmit(handleSettingsSubmit)}
          className="space-y-4"
        >
          {modalError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {modalError}
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Low Stock Alert Threshold</Label>
            <Input
              type="number"
              min={0}
              className="font-mono"
              placeholder="e.g. 5"
              {...settingsForm.register("lowStockThreshold", {
                setValueAs: (v) => (v === "" ? undefined : Number(v)),
              })}
            />
            {settingsForm.formState.errors.lowStockThreshold && (
              <p className="text-xs text-red-600">
                {settingsForm.formState.errors.lowStockThreshold.message}
              </p>
            )}
          </div>

          <div className="space-y-2.5 text-sm font-medium">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                {...settingsForm.register("trackInventory")}
                className="h-4 w-4 accent-brand"
              />
              Track stock quantity for this variant
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                {...settingsForm.register("allowBackorder")}
                className="h-4 w-4 accent-brand"
              />
              Allow backorders / supplier-on-demand fulfillment
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSettingsTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={settingsForm.formState.isSubmitting}
            >
              {settingsForm.formState.isSubmitting
                ? "Saving..."
                : "Save Policy"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
