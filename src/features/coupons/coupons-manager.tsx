"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  Edit3,
  Plus,
  TicketPercent,
  Trash2,
} from "lucide-react";
import { useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { CopyButton } from "@/components/shared/copy-button";
import { TableEmptyState } from "@/components/shared/data-state";
import { SearchInput } from "@/components/shared/search-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { formatDateTime } from "@/features/orders/order-badges";
import { ApiClientError } from "@/lib/api-client";
import { formatBdt } from "@/lib/utils";
import {
  createAdminCoupon,
  deleteAdminCoupon,
  fetchAdminCoupons,
  updateAdminCoupon,
} from "@/services/coupons.service";
import type { CouponRecord, DiscountType } from "@/types/api";

function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function CouponsManager() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<"" | "true" | "false">("");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<CouponRecord | null>(null);
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [discountType, setDiscountType] = useState<DiscountType>("PERCENTAGE");
  const [discountValue, setDiscountValue] = useState("");
  const [maxDiscountAmount, setMaxDiscountAmount] = useState("");
  const [minOrderAmount, setMinOrderAmount] = useState("");
  const [usageLimit, setUsageLimit] = useState("");
  const [perUserLimit, setPerUserLimit] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [confirmDeleteCoupon, setConfirmDeleteCoupon] =
    useState<CouponRecord | null>(null);
  const [deletingCoupon, setDeletingCoupon] = useState(false);

  const couponsQuery = useQuery({
    queryKey: ["admin-coupons", page, search, activeFilter],
    queryFn: () =>
      fetchAdminCoupons({
        page,
        limit: 20,
        search: search || undefined,
        isActive: activeFilter || undefined,
      }),
  });

  const coupons = couponsQuery.data?.items ?? [];
  const meta = couponsQuery.data?.meta;

  const openCreateModal = () => {
    setEditingCoupon(null);
    setCode("");
    setDescription("");
    setDiscountType("PERCENTAGE");
    setDiscountValue("");
    setMaxDiscountAmount("");
    setMinOrderAmount("");
    setUsageLimit("");
    setPerUserLimit("");
    setStartsAt("");
    setExpiresAt("");
    setIsActive(true);
    setFormError(null);
    setDialogOpen(true);
  };

  const openEditModal = (coupon: CouponRecord) => {
    setEditingCoupon(coupon);
    setCode(coupon.code);
    setDescription(coupon.description ?? "");
    setDiscountType(coupon.discountType);
    setDiscountValue(coupon.discountValue);
    setMaxDiscountAmount(coupon.maxDiscountAmount ?? "");
    setMinOrderAmount(coupon.minOrderAmount ?? "");
    setUsageLimit(coupon.usageLimit ? String(coupon.usageLimit) : "");
    setPerUserLimit(coupon.perUserLimit ? String(coupon.perUserLimit) : "");
    setStartsAt(toDateInputValue(coupon.startsAt));
    setExpiresAt(toDateInputValue(coupon.expiresAt));
    setIsActive(coupon.isActive);
    setFormError(null);
    setDialogOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);

    try {
      const payload = {
        code: code.trim().toUpperCase(),
        description: description.trim() || null,
        discountType,
        discountValue: Number(discountValue),
        maxDiscountAmount:
          discountType === "PERCENTAGE" && maxDiscountAmount.trim()
            ? Number(maxDiscountAmount)
            : null,
        minOrderAmount: minOrderAmount.trim() ? Number(minOrderAmount) : null,
        usageLimit: usageLimit.trim() ? Number(usageLimit) : null,
        perUserLimit: perUserLimit.trim() ? Number(perUserLimit) : null,
        startsAt: startsAt ? new Date(startsAt).toISOString() : null,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
        isActive,
      };

      if (editingCoupon) {
        await updateAdminCoupon(editingCoupon.id, payload);
      } else {
        await createAdminCoupon(payload);
      }

      await queryClient.invalidateQueries({ queryKey: ["admin-coupons"] });
      setDialogOpen(false);
    } catch (err) {
      setFormError(
        err instanceof ApiClientError ? err.message : "Failed to save coupon.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (coupon: CouponRecord) => {
    setListError(null);
    try {
      await updateAdminCoupon(coupon.id, { isActive: !coupon.isActive });
      await queryClient.invalidateQueries({ queryKey: ["admin-coupons"] });
    } catch (err) {
      setListError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to toggle coupon.",
      );
    }
  };

  const handleDelete = async (coupon: CouponRecord) => {
    setListError(null);
    setDeletingCoupon(true);
    try {
      await deleteAdminCoupon(coupon.id);
      await queryClient.invalidateQueries({ queryKey: ["admin-coupons"] });
      setConfirmDeleteCoupon(null);
    } catch (err) {
      setConfirmDeleteCoupon(null);
      setListError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to delete coupon.",
      );
    } finally {
      setDeletingCoupon(false);
    }
  };

  const applySearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Promo Codes &amp; Coupons
          </h1>
          <p className="text-sm text-muted-foreground">
            Create percentage or fixed BDT discount codes with minimum spend, caps, and atomic usage limits.
          </p>
        </div>

        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          <span>New Promo Code</span>
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <form onSubmit={applySearch} className="grid gap-3 md:grid-cols-4">
            <SearchInput
              containerClassName="md:col-span-2"
              value={searchInput}
              onChange={(val) => setSearchInput(val)}
              onClear={() => {
                setSearch("");
                setPage(1);
              }}
              placeholder="Search promo code or description..."
            />

            <Select
              value={activeFilter}
              onChange={(e) => {
                setActiveFilter(e.target.value as "" | "true" | "false");
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              <option value="true">Active only</option>
              <option value="false">Inactive only</option>
            </Select>

            <Button type="submit" variant="secondary">
              Search
            </Button>
          </form>
        </CardContent>
      </Card>

      {listError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {listError}
        </div>
      )}

      {/* Coupons Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <TicketPercent className="h-4 w-4 text-brand" />
            <span>Coupons Registry</span>
          </CardTitle>
          {meta && (
            <span className="text-xs text-muted-foreground">
              {meta.total} coupons
            </span>
          )}
        </CardHeader>
        <CardContent>
          {couponsQuery.isLoading ? (
            <TableRowsSkeleton rows={5} cols={7} />
          ) : coupons.length === 0 ? (
            <TableEmptyState
              icon={<TicketPercent className="h-5 w-5" />}
              title="No coupons found"
              description="Create a promo code for seasonal offers or customer retargeting."
              hasFilters={Boolean(search || activeFilter)}
              onResetFilters={() => {
                setSearchInput("");
                setSearch("");
                setActiveFilter("");
                setPage(1);
              }}
            />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Discount</TableHead>
                    <TableHead>Rules</TableHead>
                    <TableHead>Usage</TableHead>
                    <TableHead>Schedule</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {coupons.map((coupon) => (
                    <TableRow key={coupon.id}>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-sm font-bold text-brand">
                            {coupon.code}
                          </span>
                          <CopyButton value={coupon.code} iconOnly />
                        </div>
                        {coupon.description && (
                          <p className="max-w-xs truncate text-xs text-muted-foreground">
                            {coupon.description}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="font-semibold">
                        {coupon.discountType === "PERCENTAGE"
                          ? `${Number(coupon.discountValue)}% OFF`
                          : `${formatBdt(coupon.discountValue)} OFF`}
                        {coupon.maxDiscountAmount && (
                          <p className="text-[11px] font-normal text-muted-foreground">
                            Max {formatBdt(coupon.maxDiscountAmount)}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        <p>
                          Min order:{" "}
                          {coupon.minOrderAmount
                            ? formatBdt(coupon.minOrderAmount)
                            : "None"}
                        </p>
                        <p>
                          Per user:{" "}
                          {coupon.perUserLimit ?? "Unlimited"}
                        </p>
                      </TableCell>
                      <TableCell className="font-mono text-xs font-medium">
                        {coupon.usedCount} / {coupon.usageLimit ?? "∞"}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {coupon.expiresAt
                          ? `Ends ${formatDateTime(coupon.expiresAt)}`
                          : "No expiry"}
                      </TableCell>
                      <TableCell>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(coupon)}
                          className="cursor-pointer"
                        >
                          <Badge
                            variant={coupon.isActive ? "success" : "neutral"}
                          >
                            {coupon.isActive ? "Active" : "Paused"}
                          </Badge>
                        </button>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEditModal(coupon)}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={coupon.usedCount > 0}
                            onClick={() => setConfirmDeleteCoupon(coupon)}
                            title={
                              coupon.usedCount > 0
                                ? "Used coupons cannot be deleted; pause instead"
                                : "Delete unused coupon"
                            }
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
                <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
                  <p className="text-xs text-muted-foreground">
                    Page {meta.page} of {meta.totalPages}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={meta.page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Prev
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={meta.page >= meta.totalPages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Create / Edit Dialog */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={
          editingCoupon ? `Edit Coupon · ${editingCoupon.code}` : "Create Promo Code"
        }
        className="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cpnCode">Promo Code</Label>
              <Input
                id="cpnCode"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="EID2026"
                className="font-mono uppercase"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cpnType">Discount Type</Label>
              <Select
                id="cpnType"
                value={discountType}
                onChange={(e) =>
                  setDiscountType(e.target.value as DiscountType)
                }
              >
                <option value="PERCENTAGE">Percentage (%)</option>
                <option value="FIXED">Fixed Amount (BDT)</option>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cpnDesc">Description (optional)</Label>
            <Input
              id="cpnDesc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Eid gadget flash sale discount"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="cpnValue">
                {discountType === "PERCENTAGE"
                  ? "Percentage (%)"
                  : "Amount (BDT)"}
              </Label>
              <Input
                id="cpnValue"
                type="number"
                step="0.01"
                min={0.01}
                max={discountType === "PERCENTAGE" ? 100 : undefined}
                required
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cpnMax">Max Cap (BDT)</Label>
              <Input
                id="cpnMax"
                type="number"
                step="0.01"
                min={1}
                value={maxDiscountAmount}
                onChange={(e) => setMaxDiscountAmount(e.target.value)}
                disabled={discountType === "FIXED"}
                placeholder="Optional"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cpnMin">Min Order (BDT)</Label>
              <Input
                id="cpnMin"
                type="number"
                step="0.01"
                min={0}
                value={minOrderAmount}
                onChange={(e) => setMinOrderAmount(e.target.value)}
                placeholder="Optional"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cpnUsage">Total Usage Limit</Label>
              <Input
                id="cpnUsage"
                type="number"
                min={1}
                value={usageLimit}
                onChange={(e) => setUsageLimit(e.target.value)}
                placeholder="Unlimited"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cpnPerUser">Per-User Limit</Label>
              <Input
                id="cpnPerUser"
                type="number"
                min={1}
                value={perUserLimit}
                onChange={(e) => setPerUserLimit(e.target.value)}
                placeholder="Unlimited"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cpnStart">Starts At (optional)</Label>
              <Input
                id="cpnStart"
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cpnEnd">Expires At (optional)</Label>
              <Input
                id="cpnEnd"
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-foreground">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="rounded border-border"
            />
            <span>Coupon is active and redeemable at checkout</span>
          </label>

          {formError && (
            <p className="text-xs font-medium text-red-600">{formError}</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Saving..." : editingCoupon ? "Update Coupon" : "Create Coupon"}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(confirmDeleteCoupon)}
        onClose={() => {
          if (!deletingCoupon) setConfirmDeleteCoupon(null);
        }}
        onConfirm={() => {
          if (confirmDeleteCoupon) void handleDelete(confirmDeleteCoupon);
        }}
        loading={deletingCoupon}
        title="Delete Promo Code"
        description={
          confirmDeleteCoupon
            ? `Permanently delete unused coupon "${confirmDeleteCoupon.code}"?`
            : ""
        }
        confirmLabel="Delete Coupon"
      />
    </div>
  );
}
