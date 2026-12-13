"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Search, Trash2, X, Zap } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { TableRowsSkeleton } from "@/components/ui/skeleton";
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
import { fetchProducts } from "@/services/catalog.service";
import {
  createAdminFlashSale,
  deleteAdminFlashSale,
  fetchAdminFlashSales,
  updateAdminFlashSale,
} from "@/services/flash-sales.service";
import type { FlashSaleRecord } from "@/types/api";

interface DraftFlashItem {
  variantId: string;
  label: string;
  sku: string;
  regularPrice: number;
  salePrice: string;
  maxQtyPerOrder: string;
  stockCap: string;
}

const RUNTIME_BADGE: Record<
  FlashSaleRecord["runtimeStatus"],
  "success" | "default" | "neutral" | "warning"
> = {
  LIVE: "success",
  SCHEDULED: "default",
  ENDED: "neutral",
  PAUSED: "warning",
};

function defaultDateTimeRange(): { start: string; end: string } {
  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const toLocalInput = (d: Date) => {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };
  return { start: toLocalInput(now), end: toLocalInput(in24h) };
}

export function FlashSalesManager() {
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "LIVE" | "SCHEDULED" | "ENDED" | "PAUSED"
  >("ALL");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FlashSaleRecord | null>(null);

  const [name, setName] = useState("");
  const [bannerText, setBannerText] = useState("");
  const [description, setDescription] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [draftItems, setDraftItems] = useState<DraftFlashItem[]>([]);

  const [variantSearchInput, setVariantSearchInput] = useState("");
  const [variantSearch, setVariantSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [confirmDeleteSale, setConfirmDeleteSale] =
    useState<FlashSaleRecord | null>(null);
  const [deletingSale, setDeletingSale] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const timer = setTimeout(
      () => setVariantSearch(variantSearchInput.trim()),
      220,
    );
    return () => clearTimeout(timer);
  }, [variantSearchInput]);

  const salesQuery = useQuery({
    queryKey: ["admin-flash-sales", page, statusFilter, search],
    queryFn: () =>
      fetchAdminFlashSales({
        page,
        limit: 20,
        status: statusFilter,
        search: search || undefined,
      }),
  });

  const productsQuery = useQuery({
    queryKey: ["flash-sale-variant-picker", variantSearch],
    enabled: modalOpen,
    queryFn: () =>
      fetchProducts({
        limit: 12,
        status: "ACTIVE",
        search: variantSearch || undefined,
      }),
  });

  const variantChoices = useMemo(() => {
    const products = productsQuery.data?.items ?? [];
    return products.flatMap((prod) =>
      prod.variants.map((v) => ({
        variantId: v.id,
        label: `${prod.name} — ${v.name}`,
        sku: v.sku,
        regularPrice: Number(v.price) || 0,
      })),
    );
  }, [productsQuery.data]);

  const openCreateModal = () => {
    const defaults = defaultDateTimeRange();
    setEditing(null);
    setName("");
    setBannerText("Flash Deal — Limited Time Only!");
    setDescription("");
    setStartsAt(defaults.start);
    setEndsAt(defaults.end);
    setIsActive(true);
    setDraftItems([]);
    setVariantSearchInput("");
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (sale: FlashSaleRecord) => {
    const toLocal = (iso: string) => {
      const d = new Date(iso);
      const pad = (n: number) => String(n).padStart(2, "0");
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    };

    setEditing(sale);
    setName(sale.name);
    setBannerText(sale.bannerText ?? "");
    setDescription(sale.description ?? "");
    setStartsAt(toLocal(sale.startsAt));
    setEndsAt(toLocal(sale.endsAt));
    setIsActive(sale.isActive);
    setDraftItems(
      sale.items.map((it) => ({
        variantId: it.variantId,
        label: `${it.product.name} — ${it.variantName}`,
        sku: it.sku,
        regularPrice: Number(it.regularPrice) || 0,
        salePrice: it.salePrice,
        maxQtyPerOrder:
          it.maxQtyPerOrder !== null ? String(it.maxQtyPerOrder) : "",
        stockCap: it.stockCap !== null ? String(it.stockCap) : "",
      })),
    );
    setVariantSearchInput("");
    setFormError(null);
    setModalOpen(true);
  };

  const addDraftVariant = (choice: {
    variantId: string;
    label: string;
    sku: string;
    regularPrice: number;
  }) => {
    setDraftItems((prev) => {
      if (prev.some((i) => i.variantId === choice.variantId)) {
        return prev;
      }
      const suggested = Math.max(1, Math.round(choice.regularPrice * 0.85));
      return [
        ...prev,
        {
          ...choice,
          salePrice: String(suggested),
          maxQtyPerOrder: "2",
          stockCap: "",
        },
      ];
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (draftItems.length === 0) {
      setFormError("Please add at least 1 product variant to this flash sale.");
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        name: name.trim(),
        bannerText: bannerText.trim() || null,
        description: description.trim() || null,
        startsAt: new Date(startsAt).toISOString(),
        endsAt: new Date(endsAt).toISOString(),
        isActive,
        items: draftItems.map((it) => ({
          variantId: it.variantId,
          salePrice: Number(it.salePrice),
          maxQtyPerOrder: it.maxQtyPerOrder.trim()
            ? Number(it.maxQtyPerOrder)
            : null,
          stockCap: it.stockCap.trim() ? Number(it.stockCap) : null,
        })),
      };

      if (editing) {
        await updateAdminFlashSale(editing.id, payload);
      } else {
        await createAdminFlashSale(payload);
      }

      await queryClient.invalidateQueries({ queryKey: ["admin-flash-sales"] });
      setModalOpen(false);
    } catch (err) {
      setFormError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to save flash sale.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (sale: FlashSaleRecord) => {
    setDeletingSale(true);
    setListError(null);
    try {
      await deleteAdminFlashSale(sale.id);
      await queryClient.invalidateQueries({ queryKey: ["admin-flash-sales"] });
      setConfirmDeleteSale(null);
    } catch (err) {
      setListError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to delete flash sale.",
      );
    } finally {
      setDeletingSale(false);
    }
  };

  const sales = salesQuery.data?.items ?? [];
  const meta = salesQuery.data?.meta;

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Scheduled Flash Sales Engine
          </h1>
          <p className="text-sm text-muted-foreground">
            Run time-limited deals that automatically override product &amp; checkout pricing during the scheduled window.
          </p>
        </div>

        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          <span>Schedule Flash Sale</span>
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
            <Input
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(1);
              }}
              placeholder="Search campaign name, banner, or SKU..."
              className="pl-9"
            />
          </div>
          <div className="w-full sm:w-44">
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(
                  e.target.value as
                    | "ALL"
                    | "LIVE"
                    | "SCHEDULED"
                    | "ENDED"
                    | "PAUSED",
                );
                setPage(1);
              }}
            >
              <option value="ALL">All Campaigns</option>
              <option value="LIVE">Live Now</option>
              <option value="SCHEDULED">Upcoming</option>
              <option value="ENDED">Ended</option>
              <option value="PAUSED">Paused</option>
            </Select>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {listError && (
            <p className="text-xs font-medium text-red-600">{listError}</p>
          )}

          {salesQuery.isLoading ? (
            <TableRowsSkeleton rows={5} cols={6} />
          ) : sales.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Zap className="mb-3 h-8 w-8 text-zinc-400" />
              <p className="text-sm font-semibold text-foreground">
                No flash sales scheduled
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Launch countdown campaigns for weekend drops or slow-moving gadget inventory.
              </p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Campaign</TableHead>
                    <TableHead>Variants &amp; Sale Prices</TableHead>
                    <TableHead>Schedule Window</TableHead>
                    <TableHead>Flash Sales Performance</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sales.map((sale) => (
                    <TableRow key={sale.id}>
                      <TableCell>
                        <p className="font-semibold text-foreground">
                          {sale.name}
                        </p>
                        {sale.bannerText && (
                          <p className="text-xs text-muted-foreground">
                            {sale.bannerText}
                          </p>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1 text-xs">
                          {sale.items.map((it) => (
                            <div key={it.id} className="flex items-center gap-2">
                              <span className="truncate font-medium text-foreground">
                                {it.product.name} ({it.sku})
                              </span>
                              <span className="font-mono font-semibold text-brand">
                                {formatBdt(it.salePrice)}
                              </span>
                              <span className="text-[11px] text-muted-foreground">
                                (-{it.discountPercent}%)
                              </span>
                            </div>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        <div>Start: {formatDateTime(sale.startsAt)}</div>
                        <div>End: {formatDateTime(sale.endsAt)}</div>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        <div className="font-semibold text-foreground">
                          {sale.stats.unitsSold} sold
                        </div>
                        <div className="text-emerald-700">
                          {formatBdt(sale.stats.revenue)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={RUNTIME_BADGE[sale.runtimeStatus]}>
                          {sale.runtimeStatus}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => openEditModal(sale)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setConfirmDeleteSale(sale)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-red-600" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {meta && meta.totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-border pt-4">
                  <p className="text-xs text-muted-foreground">
                    Page {meta.page} of {meta.totalPages} ({meta.total} total)
                  </p>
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
            </>
          )}
        </CardContent>
      </Card>

      {/* Create / Edit Flash Sale Dialog */}
      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Flash Sale" : "Schedule Flash Sale"}
        description="Flash prices activate automatically at Start Time and revert cleanly at End Time."
        className="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="flashName">Campaign Name</Label>
              <Input
                id="flashName"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Friday Tech Thunder Drop"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="flashBanner">Countdown Banner Text</Label>
              <Input
                id="flashBanner"
                value={bannerText}
                onChange={(e) => setBannerText(e.target.value)}
                placeholder="e.g. Ends Tonight — Up to 35% Off!"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="flashStart">Starts At</Label>
              <Input
                id="flashStart"
                type="datetime-local"
                required
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="flashEnd">Ends At</Label>
              <Input
                id="flashEnd"
                type="datetime-local"
                required
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
              />
            </div>
          </div>

          {/* Variant Selector */}
          <div className="space-y-2 rounded-xl border border-border bg-surface-subtle/60 p-3">
            <Label>Select Flash Sale SKUs &amp; Discounted Prices</Label>
            <Input
              value={variantSearchInput}
              onChange={(e) => setVariantSearchInput(e.target.value)}
              placeholder="Search active product or SKU..."
            />
            {variantChoices.length > 0 && (
              <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-border bg-surface p-1.5">
                {variantChoices.map((choice) => (
                  <button
                    key={choice.variantId}
                    type="button"
                    onClick={() => addDraftVariant(choice)}
                    className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs hover:bg-surface-muted"
                  >
                    <span className="truncate font-medium text-foreground">
                      {choice.label}{" "}
                      <span className="font-mono text-muted-foreground">
                        ({choice.sku})
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-brand">
                      Reg {formatBdt(choice.regularPrice)} +
                    </span>
                  </button>
                ))}
              </div>
            )}

            {draftItems.length > 0 && (
              <div className="space-y-2 pt-2">
                {draftItems.map((it) => (
                  <div
                    key={it.variantId}
                    className="grid items-center gap-2 rounded-lg border border-border bg-surface p-2.5 text-xs sm:grid-cols-12"
                  >
                    <div className="min-w-0 sm:col-span-5">
                      <p className="truncate font-medium text-foreground">
                        {it.label}
                      </p>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {it.sku} · Reg {formatBdt(it.regularPrice)}
                      </p>
                    </div>
                    <div className="sm:col-span-3">
                      <Label className="text-[10px]">Sale Price (BDT)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        min={1}
                        required
                        value={it.salePrice}
                        onChange={(e) =>
                          setDraftItems((prev) =>
                            prev.map((row) =>
                              row.variantId === it.variantId
                                ? { ...row, salePrice: e.target.value }
                                : row,
                            ),
                          )
                        }
                        className="h-8"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Label className="text-[10px]">Max/Order</Label>
                      <Input
                        type="number"
                        min={1}
                        placeholder="∞"
                        value={it.maxQtyPerOrder}
                        onChange={(e) =>
                          setDraftItems((prev) =>
                            prev.map((row) =>
                              row.variantId === it.variantId
                                ? { ...row, maxQtyPerOrder: e.target.value }
                                : row,
                            ),
                          )
                        }
                        className="h-8"
                      />
                    </div>
                    <div className="sm:col-span-1">
                      <Label className="text-[10px]">Cap</Label>
                      <Input
                        type="number"
                        min={1}
                        placeholder="∞"
                        value={it.stockCap}
                        onChange={(e) =>
                          setDraftItems((prev) =>
                            prev.map((row) =>
                              row.variantId === it.variantId
                                ? { ...row, stockCap: e.target.value }
                                : row,
                            ),
                          )
                        }
                        className="h-8 px-1.5"
                      />
                    </div>
                    <div className="flex justify-end sm:col-span-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setDraftItems((prev) =>
                            prev.filter((row) => row.variantId !== it.variantId),
                          )
                        }
                      >
                        <X className="h-3.5 w-3.5 text-red-600" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="flashDesc">Internal Notes (Optional)</Label>
            <RichTextEditor
              id="flashDesc"
              compact
              outputFormat="text"
              value={description}
              onChange={setDescription}
              placeholder="Flash sale internal campaign notes..."
            />
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4"
            />
            <span>Campaign enabled</span>
          </label>

          {formError && (
            <p className="text-xs font-medium text-red-600">{formError}</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving
                ? "Saving..."
                : editing
                  ? "Save Changes"
                  : "Launch Flash Sale"}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(confirmDeleteSale)}
        onClose={() => setConfirmDeleteSale(null)}
        onConfirm={() => {
          if (confirmDeleteSale) {
            void handleDelete(confirmDeleteSale);
          }
        }}
        title="Delete Flash Sale"
        description={`Delete flash sale "${confirmDeleteSale?.name ?? ""}"? Any active discount pricing will immediately revert to regular variant prices.`}
        confirmLabel="Delete Flash Sale"
        loading={deletingSale}
      />
    </div>
  );
}
