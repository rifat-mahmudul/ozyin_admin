"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Layers,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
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
import {
  createAdminBundle,
  deleteAdminBundle,
  fetchAdminBundles,
  updateAdminBundle,
} from "@/services/bundles.service";
import { fetchProducts } from "@/services/catalog.service";
import type { BundleDiscountType, BundleRecord } from "@/types/api";

function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

interface DraftBundleItem {
  variantId: string;
  label: string;
  sku: string;
  unitPrice: number;
  quantity: number;
}

export function BundlesManager() {
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [activeFilter, setActiveFilter] = useState<"" | "true" | "false">("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BundleRecord | null>(null);

  const [name, setName] = useState("");
  const [badgeText, setBadgeText] = useState("");
  const [description, setDescription] = useState("");
  const [discountType, setDiscountType] =
    useState<BundleDiscountType>("PERCENTAGE");
  const [discountValue, setDiscountValue] = useState("10");
  const [priority, setPriority] = useState("10");
  const [isActive, setIsActive] = useState(true);
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [draftItems, setDraftItems] = useState<DraftBundleItem[]>([]);

  const [variantSearchInput, setVariantSearchInput] = useState("");
  const [variantSearch, setVariantSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [confirmDeleteBundle, setConfirmDeleteBundle] =
    useState<BundleRecord | null>(null);
  const [deletingBundle, setDeletingBundle] = useState(false);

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

  const bundlesQuery = useQuery({
    queryKey: ["admin-bundles", page, activeFilter, search],
    queryFn: () =>
      fetchAdminBundles({
        page,
        limit: 20,
        isActive: activeFilter || undefined,
        search: search || undefined,
      }),
  });

  const productsQuery = useQuery({
    queryKey: ["bundle-variant-picker", variantSearch],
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
        unitPrice: Number(v.price) || 0,
      })),
    );
  }, [productsQuery.data]);

  const bundlePreview = useMemo(() => {
    const rawTotal = draftItems.reduce(
      (sum, it) => sum + it.unitPrice * it.quantity,
      0,
    );
    const val = Number(discountValue) || 0;
    const rawDiscount =
      discountType === "PERCENTAGE" ? (rawTotal * val) / 100 : val;
    const savings = Math.min(rawTotal, Math.max(0, rawDiscount));
    return {
      rawTotal,
      savings,
      finalPrice: Math.max(0, rawTotal - savings),
    };
  }, [draftItems, discountType, discountValue]);

  const openCreateModal = () => {
    setEditing(null);
    setName("");
    setBadgeText("Combo Save");
    setDescription("");
    setDiscountType("PERCENTAGE");
    setDiscountValue("10");
    setPriority("10");
    setIsActive(true);
    setStartsAt("");
    setEndsAt("");
    setDraftItems([]);
    setVariantSearchInput("");
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (bundle: BundleRecord) => {
    setEditing(bundle);
    setName(bundle.name);
    setBadgeText(bundle.badgeText ?? "");
    setDescription(bundle.description ?? "");
    setDiscountType(bundle.discountType);
    setDiscountValue(bundle.discountValue);
    setPriority(String(bundle.priority));
    setIsActive(bundle.isActive);
    setStartsAt(toDateInputValue(bundle.startsAt));
    setEndsAt(toDateInputValue(bundle.endsAt));
    setDraftItems(
      bundle.items.map((it) => ({
        variantId: it.variantId,
        label: `${it.product.name} — ${it.variantName}`,
        sku: it.sku,
        unitPrice: Number(it.unitPrice) || 0,
        quantity: it.quantity,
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
    unitPrice: number;
  }) => {
    setDraftItems((prev) => {
      const existing = prev.find((i) => i.variantId === choice.variantId);
      if (existing) {
        return prev.map((i) =>
          i.variantId === choice.variantId
            ? { ...i, quantity: Math.min(20, i.quantity + 1) }
            : i,
        );
      }
      return [...prev, { ...choice, quantity: 1 }];
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (draftItems.length < 2) {
      setFormError("Please add at least 2 distinct product variants to form a bundle.");
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim() || null,
        badgeText: badgeText.trim() || null,
        discountType,
        discountValue: Number(discountValue),
        isActive,
        startsAt: startsAt ? new Date(startsAt).toISOString() : null,
        endsAt: endsAt ? new Date(endsAt).toISOString() : null,
        priority: Number(priority) || 0,
        items: draftItems.map((i) => ({
          variantId: i.variantId,
          quantity: i.quantity,
        })),
      };

      if (editing) {
        await updateAdminBundle(editing.id, payload);
      } else {
        await createAdminBundle(payload);
      }

      await queryClient.invalidateQueries({ queryKey: ["admin-bundles"] });
      setModalOpen(false);
    } catch (err) {
      setFormError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to save product bundle.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (bundle: BundleRecord) => {
    setDeletingBundle(true);
    setListError(null);
    try {
      await deleteAdminBundle(bundle.id);
      await queryClient.invalidateQueries({ queryKey: ["admin-bundles"] });
      setConfirmDeleteBundle(null);
    } catch (err) {
      setListError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to delete bundle.",
      );
    } finally {
      setDeletingBundle(false);
    }
  };

  const bundles = bundlesQuery.data?.items ?? [];
  const meta = bundlesQuery.data?.meta;

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Product Bundles &amp; Cart Upsells
          </h1>
          <p className="text-sm text-muted-foreground">
            Create combo deals that automatically apply savings at checkout and show upsell prompts inside the shopping cart.
          </p>
        </div>

        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          <span>New Bundle</span>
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
              placeholder="Search bundle name, badge, or SKU..."
              className="pl-9"
            />
          </div>
          <div className="w-full sm:w-44">
            <Select
              value={activeFilter}
              onChange={(e) => {
                setActiveFilter(e.target.value as "" | "true" | "false");
                setPage(1);
              }}
            >
              <option value="">All Bundles</option>
              <option value="true">Active Only</option>
              <option value="false">Paused Only</option>
            </Select>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {listError && (
            <p className="text-xs font-medium text-red-600">{listError}</p>
          )}

          {bundlesQuery.isLoading ? (
            <TableRowsSkeleton rows={5} cols={6} />
          ) : bundles.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Layers className="mb-3 h-8 w-8 text-zinc-400" />
              <p className="text-sm font-semibold text-foreground">
                No product bundles yet
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Combine complementary gadgets (e.g. Earbuds + Fast Charger) to increase Average Order Value.
              </p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Bundle</TableHead>
                    <TableHead>Included Items</TableHead>
                    <TableHead>Pricing &amp; Savings</TableHead>
                    <TableHead>Orders / Revenue</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {bundles.map((bundle) => (
                    <TableRow key={bundle.id}>
                      <TableCell>
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-foreground">
                              {bundle.name}
                            </span>
                            {bundle.badgeText && (
                              <Badge variant="default">
                                {bundle.badgeText}
                              </Badge>
                            )}
                          </div>
                          {bundle.startsAt || bundle.endsAt ? (
                            <p className="text-[11px] text-muted-foreground">
                              {bundle.startsAt
                                ? `From ${formatDateTime(bundle.startsAt)}`
                                : "Immediate"}{" "}
                              {bundle.endsAt
                                ? `→ ${formatDateTime(bundle.endsAt)}`
                                : ""}
                            </p>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-0.5 text-xs">
                          {bundle.items.map((it) => (
                            <p key={it.id} className="text-foreground">
                              {it.quantity}× {it.product.name}{" "}
                              <span className="font-mono text-[11px] text-muted-foreground">
                                ({it.sku})
                              </span>
                            </p>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs">
                        <div className="font-mono font-semibold text-foreground">
                          {formatBdt(bundle.bundlePrice)}
                        </div>
                        <div className="text-emerald-700">
                          Saves {formatBdt(bundle.estimatedSavings)} (
                          {bundle.discountType === "PERCENTAGE"
                            ? `${Number(bundle.discountValue)}%`
                            : formatBdt(bundle.discountValue)}
                          )
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        <div className="font-semibold text-foreground">
                          {bundle.stats.ordersCount} orders
                        </div>
                        <div className="text-muted-foreground">
                          {formatBdt(bundle.stats.revenueGenerated)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={bundle.isActive ? "success" : "neutral"}
                        >
                          {bundle.isActive ? "Active" : "Paused"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => openEditModal(bundle)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setConfirmDeleteBundle(bundle)}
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

      {/* Create / Edit Bundle Modal */}
      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Product Bundle" : "Create Product Bundle"}
        description="Customers who have all selected variants in cart automatically unlock this combo discount."
        className="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="bundleName">Bundle Title</Label>
              <Input
                id="bundleName"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Earbuds + 30W Charger Kit"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bundleBadge">Badge Label</Label>
              <Input
                id="bundleBadge"
                value={badgeText}
                onChange={(e) => setBadgeText(e.target.value)}
                placeholder="e.g. Combo Save"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="bundleDiscountType">Discount Type</Label>
              <Select
                id="bundleDiscountType"
                value={discountType}
                onChange={(e) =>
                  setDiscountType(e.target.value as BundleDiscountType)
                }
              >
                <option value="PERCENTAGE">Percentage (%)</option>
                <option value="FIXED_AMOUNT">Fixed Amount (BDT)</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bundleDiscountValue">Discount Value</Label>
              <Input
                id="bundleDiscountValue"
                type="number"
                step="0.01"
                min={0.01}
                required
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bundlePriority">Priority</Label>
              <Input
                id="bundlePriority"
                type="number"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="bundleStart">Starts At (Optional)</Label>
              <Input
                id="bundleStart"
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bundleEnd">Ends At (Optional)</Label>
              <Input
                id="bundleEnd"
                type="datetime-local"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
              />
            </div>
          </div>

          {/* Variant Selector */}
          <div className="space-y-2 rounded-xl border border-border bg-surface-subtle/60 p-3">
            <Label>Add Bundle Products (Min 2 Variants)</Label>
            <Input
              value={variantSearchInput}
              onChange={(e) => setVariantSearchInput(e.target.value)}
              placeholder="Search active product or SKU to add..."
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
                      {formatBdt(choice.unitPrice)} +
                    </span>
                  </button>
                ))}
              </div>
            )}

            {draftItems.length > 0 && (
              <div className="space-y-1.5 pt-2">
                {draftItems.map((it) => (
                  <div
                    key={it.variantId}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">
                        {it.label}
                      </p>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {it.sku} · {formatBdt(it.unitPrice)} each
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        min={1}
                        max={20}
                        value={it.quantity}
                        onChange={(e) => {
                          const q = Math.max(
                            1,
                            Math.min(20, Number(e.target.value) || 1),
                          );
                          setDraftItems((prev) =>
                            prev.map((row) =>
                              row.variantId === it.variantId
                                ? { ...row, quantity: q }
                                : row,
                            ),
                          );
                        }}
                        className="h-8 w-16 text-center"
                      />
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

                <div className="flex items-center justify-between rounded-lg bg-carbon px-3 py-2 text-xs text-white">
                  <span>
                    Regular Total: {formatBdt(bundlePreview.rawTotal)} · Saves{" "}
                    {formatBdt(bundlePreview.savings)}
                  </span>
                  <span className="font-mono font-bold text-brand">
                    Combo Price: {formatBdt(bundlePreview.finalPrice)}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bundleDesc">Description (Optional)</Label>
            <RichTextEditor
              id="bundleDesc"
              compact
              outputFormat="text"
              maxLength={1000}
              value={description}
              onChange={setDescription}
              placeholder="Bundle highlights and savings details..."
            />
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4"
            />
            <span>Bundle is active and live</span>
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
              {saving ? "Saving..." : editing ? "Save Changes" : "Create Bundle"}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(confirmDeleteBundle)}
        onClose={() => setConfirmDeleteBundle(null)}
        onConfirm={() => {
          if (confirmDeleteBundle) {
            void handleDelete(confirmDeleteBundle);
          }
        }}
        title="Delete Product Bundle"
        description={`Delete bundle "${confirmDeleteBundle?.name ?? ""}"? Historical order records will remain intact.`}
        confirmLabel="Delete Bundle"
        loading={deletingBundle}
      />
    </div>
  );
}
