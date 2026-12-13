"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  Gift,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Truck,
} from "lucide-react";
import { useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ImageUploadField } from "@/components/shared/image-upload-field";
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
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { ApiClientError } from "@/lib/api-client";
import { formatBdt } from "@/lib/utils";
import {
  createAdminOffer,
  deleteAdminOffer,
  fetchAdminOffers,
  updateAdminOffer,
} from "@/services/offers.service";
import type { OfferDiscountType, OfferRecord } from "@/types/api";

function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function OffersManager() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<"" | "true" | "false">("");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState<OfferRecord | null>(null);
  const [previewOffer, setPreviewOffer] = useState<OfferRecord | null>(null);

  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [badgeText, setBadgeText] = useState("SPECIAL OFFER");
  const [firstOrderOnly, setFirstOrderOnly] = useState(true);
  const [autoApply, setAutoApply] = useState(true);
  const [freeDelivery, setFreeDelivery] = useState(true);
  const [discountType, setDiscountType] =
    useState<OfferDiscountType>("PERCENTAGE");
  const [discountValue, setDiscountValue] = useState("10");
  const [maxDiscountAmount, setMaxDiscountAmount] = useState("");
  const [minOrderAmount, setMinOrderAmount] = useState("");
  const [usageLimit, setUsageLimit] = useState("");
  const [priority, setPriority] = useState("10");
  const [startsAt, setStartsAt] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [isActive, setIsActive] = useState(true);

  const [showPopup, setShowPopup] = useState(true);
  const [popupTitle, setPopupTitle] = useState("");
  const [popupDescription, setPopupDescription] = useState("");
  const [popupImage, setPopupImage] = useState("");
  const [popupImagePublicId, setPopupImagePublicId] = useState<
    string | undefined
  >(undefined);
  const [ctaText, setCTAtext] = useState("Claim Offer Now");
  const [ctaUrl, setCtaUrl] = useState("/products");

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [confirmDeleteOffer, setConfirmDeleteOffer] =
    useState<OfferRecord | null>(null);
  const [deletingOffer, setDeletingOffer] = useState(false);

  const offersQuery = useQuery({
    queryKey: ["admin-offers", page, search, activeFilter],
    queryFn: () =>
      fetchAdminOffers({
        page,
        limit: 20,
        search: search || undefined,
        isActive: activeFilter || undefined,
      }),
  });

  const offers = offersQuery.data?.items ?? [];
  const meta = offersQuery.data?.meta;

  const openCreateModal = () => {
    setEditingOffer(null);
    setTitle("");
    setSubtitle("");
    setBadgeText("FIRST ORDER");
    setFirstOrderOnly(true);
    setAutoApply(true);
    setFreeDelivery(true);
    setDiscountType("PERCENTAGE");
    setDiscountValue("10");
    setMaxDiscountAmount("");
    setMinOrderAmount("");
    setUsageLimit("");
    setPriority("10");
    setStartsAt("");
    setExpiresAt("");
    setIsActive(true);
    setShowPopup(true);
    setPopupTitle("");
    setPopupDescription("");
    setPopupImage("");
    setPopupImagePublicId(undefined);
    setCTAtext("Shop & Claim Offer");
    setCtaUrl("/products");
    setFormError(null);
    setDialogOpen(true);
  };

  const openEditModal = (offer: OfferRecord) => {
    setEditingOffer(offer);
    setTitle(offer.title);
    setSubtitle(offer.subtitle ?? "");
    setBadgeText(offer.badgeText ?? "");
    setFirstOrderOnly(offer.firstOrderOnly);
    setAutoApply(offer.autoApply);
    setFreeDelivery(offer.freeDelivery);
    setDiscountType(offer.discountType);
    setDiscountValue(offer.discountValue);
    setMaxDiscountAmount(offer.maxDiscountAmount ?? "");
    setMinOrderAmount(offer.minOrderAmount ?? "");
    setUsageLimit(offer.usageLimit ? String(offer.usageLimit) : "");
    setPriority(String(offer.priority));
    setStartsAt(toDateInputValue(offer.startsAt));
    setExpiresAt(toDateInputValue(offer.expiresAt));
    setIsActive(offer.isActive);
    setShowPopup(offer.showPopup);
    setPopupTitle(offer.popupTitle ?? "");
    setPopupDescription(offer.popupDescription ?? "");
    setPopupImage(offer.popupImage ?? "");
    setPopupImagePublicId(offer.popupImagePublicId ?? undefined);
    setCTAtext(offer.ctaText ?? "");
    setCtaUrl(offer.ctaUrl ?? "");
    setFormError(null);
    setDialogOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);

    try {
      const payload = {
        title: title.trim(),
        subtitle: subtitle.trim() || null,
        badgeText: badgeText.trim() || null,
        popupTitle: popupTitle.trim() || null,
        popupDescription: popupDescription.trim() || null,
        popupImage: popupImage.trim() || null,
        popupImagePublicId: popupImagePublicId ?? null,
        ctaText: ctaText.trim() || null,
        ctaUrl: ctaUrl.trim() || null,
        showPopup,
        firstOrderOnly,
        autoApply,
        discountType,
        discountValue: discountType === "NONE" ? 0 : Number(discountValue || 0),
        maxDiscountAmount:
          discountType === "PERCENTAGE" && maxDiscountAmount.trim()
            ? Number(maxDiscountAmount)
            : null,
        freeDelivery,
        minOrderAmount: minOrderAmount.trim() ? Number(minOrderAmount) : null,
        usageLimit: usageLimit.trim() ? Number(usageLimit) : null,
        priority: Number(priority || 0),
        startsAt: startsAt ? new Date(startsAt).toISOString() : null,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
        isActive,
      };

      if (editingOffer) {
        await updateAdminOffer(editingOffer.id, payload);
      } else {
        await createAdminOffer(payload);
      }

      await queryClient.invalidateQueries({ queryKey: ["admin-offers"] });
      setDialogOpen(false);
    } catch (err) {
      setFormError(
        err instanceof ApiClientError ? err.message : "Failed to save offer.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (offer: OfferRecord) => {
    setListError(null);
    try {
      await updateAdminOffer(offer.id, { isActive: !offer.isActive });
      await queryClient.invalidateQueries({ queryKey: ["admin-offers"] });
    } catch (err) {
      setListError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to toggle offer.",
      );
    }
  };

  const handleDelete = async (offer: OfferRecord) => {
    setListError(null);
    setDeletingOffer(true);
    try {
      await deleteAdminOffer(offer.id);
      await queryClient.invalidateQueries({ queryKey: ["admin-offers"] });
      setConfirmDeleteOffer(null);
    } catch (err) {
      setConfirmDeleteOffer(null);
      setListError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to delete offer.",
      );
    } finally {
      setDeletingOffer(false);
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
            Custom Offers &amp; Homepage Popups
          </h1>
          <p className="text-sm text-muted-foreground">
            Build rule-based checkout promotions (like First Order Free Delivery + 10% OFF) and configure storefront homepage popups.
          </p>
        </div>

        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          <span>New Custom Offer</span>
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <form onSubmit={applySearch} className="grid gap-3 md:grid-cols-4">
            <div className="relative md:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search offer title or popup copy..."
                className="pl-9"
              />
            </div>

            <Select
              value={activeFilter}
              onChange={(e) => {
                setActiveFilter(e.target.value as "" | "true" | "false");
                setPage(1);
              }}
            >
              <option value="">All offer states</option>
              <option value="true">Active only</option>
              <option value="false">Paused only</option>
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

      {/* Offers Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Gift className="h-4 w-4 text-brand" />
            <span>Campaigns &amp; Popups</span>
          </CardTitle>
          {meta && (
            <span className="text-xs text-muted-foreground">
              {meta.total} offers
            </span>
          )}
        </CardHeader>
        <CardContent>
          {offersQuery.isLoading ? (
            <TableRowsSkeleton rows={5} cols={6} />
          ) : offers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-10 text-center">
              <p className="text-sm font-medium text-foreground">
                No custom offers configured yet
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Create a First Order Free Delivery + 10% Discount campaign and showcase it with a homepage popup.
              </p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Offer Title</TableHead>
                    <TableHead>Benefits</TableHead>
                    <TableHead>Rules</TableHead>
                    <TableHead>Popup</TableHead>
                    <TableHead>Uses</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {offers.map((offer) => (
                    <TableRow key={offer.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-foreground">
                            {offer.title}
                          </span>
                          {offer.badgeText && (
                            <Badge variant="default">{offer.badgeText}</Badge>
                          )}
                        </div>
                        {offer.subtitle && (
                          <p className="max-w-xs truncate text-xs text-muted-foreground">
                            {offer.subtitle}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="space-y-1">
                        <div className="flex flex-wrap gap-1.5">
                          {offer.freeDelivery && (
                            <Badge variant="success">
                              <Truck className="h-3 w-3" /> Free Delivery
                            </Badge>
                          )}
                          {offer.discountType !== "NONE" && (
                            <Badge variant="warning">
                              {offer.discountType === "PERCENTAGE"
                                ? `${Number(offer.discountValue)}% OFF`
                                : `${formatBdt(offer.discountValue)} OFF`}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        <p>
                          {offer.firstOrderOnly
                            ? "First Order Only"
                            : "All Customers"}
                        </p>
                        <p>
                          Min spend:{" "}
                          {offer.minOrderAmount
                            ? formatBdt(offer.minOrderAmount)
                            : "None"}
                        </p>
                      </TableCell>
                      <TableCell>
                        {offer.showPopup ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setPreviewOffer(offer)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Preview</span>
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            Hidden
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {offer.usedCount} / {offer.usageLimit ?? "∞"}
                      </TableCell>
                      <TableCell>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(offer)}
                          className="cursor-pointer"
                        >
                          <Badge
                            variant={offer.isActive ? "success" : "neutral"}
                          >
                            {offer.isActive ? "Active" : "Paused"}
                          </Badge>
                        </button>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEditModal(offer)}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setConfirmDeleteOffer(offer)}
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

      {/* Create / Edit Offer Modal */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={
          editingOffer ? `Edit Offer · ${editingOffer.title}` : "Create Custom Offer"
        }
        description="Configure checkout discount & delivery benefits alongside storefront popup display."
        className="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="offTitle">Campaign Title</Label>
              <Input
                id="offTitle"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="First Order: Free Delivery + 10% Off"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="offBadge">Badge Text</Label>
              <Input
                id="offBadge"
                value={badgeText}
                onChange={(e) => setBadgeText(e.target.value)}
                placeholder="FIRST ORDER"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="offSubtitle">Subtitle / Checkout Banner Text</Label>
            <Input
              id="offSubtitle"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Applied automatically at checkout for new shoppers"
            />
          </div>

          {/* Eligibility & Benefit Switches */}
          <div className="grid gap-2.5 rounded-xl border border-border bg-surface-muted/50 p-3.5 text-xs sm:grid-cols-2">
            <label className="flex items-center gap-2 font-medium text-foreground">
              <input
                type="checkbox"
                checked={firstOrderOnly}
                onChange={(e) => setFirstOrderOnly(e.target.checked)}
              />
              <span>First Order Only (0 prior orders)</span>
            </label>
            <label className="flex items-center gap-2 font-medium text-foreground">
              <input
                type="checkbox"
                checked={freeDelivery}
                onChange={(e) => setFreeDelivery(e.target.checked)}
              />
              <span>Include Free Delivery (৳0 shipping)</span>
            </label>
            <label className="flex items-center gap-2 font-medium text-foreground">
              <input
                type="checkbox"
                checked={autoApply}
                onChange={(e) => setAutoApply(e.target.checked)}
              />
              <span>Auto-apply automatically at checkout</span>
            </label>
            <label className="flex items-center gap-2 font-medium text-foreground">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              <span>Campaign Active</span>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="offDiscType">Extra Discount</Label>
              <Select
                id="offDiscType"
                value={discountType}
                onChange={(e) =>
                  setDiscountType(e.target.value as OfferDiscountType)
                }
              >
                <option value="NONE">No Extra Discount</option>
                <option value="PERCENTAGE">Percentage (%)</option>
                <option value="FIXED">Fixed Amount (BDT)</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="offDiscVal">Discount Value</Label>
              <Input
                id="offDiscVal"
                type="number"
                step="0.01"
                min={0}
                max={discountType === "PERCENTAGE" ? 100 : undefined}
                disabled={discountType === "NONE"}
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="offMaxCap">Max Cap (BDT)</Label>
              <Input
                id="offMaxCap"
                type="number"
                step="0.01"
                min={1}
                disabled={discountType !== "PERCENTAGE"}
                value={maxDiscountAmount}
                onChange={(e) => setMaxDiscountAmount(e.target.value)}
                placeholder="Optional"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="offMin">Min Order (BDT)</Label>
              <Input
                id="offMin"
                type="number"
                min={0}
                value={minOrderAmount}
                onChange={(e) => setMinOrderAmount(e.target.value)}
                placeholder="0"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="offUsage">Total Usage Cap</Label>
              <Input
                id="offUsage"
                type="number"
                min={1}
                value={usageLimit}
                onChange={(e) => setUsageLimit(e.target.value)}
                placeholder="Unlimited"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="offPriority">Priority (Higher wins)</Label>
              <Input
                id="offPriority"
                type="number"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="offStart">Starts At (optional)</Label>
              <Input
                id="offStart"
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="offEnd">Expires At (optional)</Label>
              <Input
                id="offEnd"
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
              />
            </div>
          </div>

          {/* Storefront Homepage Popup Config */}
          <div className="space-y-3 rounded-xl border border-brand-border bg-brand-soft/40 p-4">
            <label className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <input
                type="checkbox"
                checked={showPopup}
                onChange={(e) => setShowPopup(e.target.checked)}
              />
              <span>Show as Storefront Homepage Popup</span>
            </label>

            {showPopup && (
              <div className="space-y-3 pt-1">
                <div className="space-y-1.5">
                  <Label htmlFor="popTitle">Popup Headline</Label>
                  <Input
                    id="popTitle"
                    value={popupTitle}
                    onChange={(e) => setPopupTitle(e.target.value)}
                    placeholder="Welcome Gift: Free Delivery + 10% OFF!"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="popDesc">Popup Description</Label>
                  <RichTextEditor
                    id="popDesc"
                    compact
                    outputFormat="text"
                    value={popupDescription}
                    onChange={setPopupDescription}
                    placeholder="Place your first gadget order today and unlock instant savings automatically."
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="popCtaText">CTA Button Text</Label>
                    <Input
                      id="popCtaText"
                      value={ctaText}
                      onChange={(e) => setCTAtext(e.target.value)}
                      placeholder="Shop Now"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="popCtaUrl">CTA Link URL</Label>
                    <Input
                      id="popCtaUrl"
                      value={ctaUrl}
                      onChange={(e) => setCtaUrl(e.target.value)}
                      placeholder="/products"
                    />
                  </div>
                </div>
                <ImageUploadField
                  label="Popup Banner Image (optional)"
                  folder="offers"
                  value={popupImage}
                  publicId={popupImagePublicId}
                  onChange={(next) => {
                    setPopupImage(next.url);
                    setPopupImagePublicId(next.publicId);
                  }}
                />
              </div>
            )}
          </div>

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
              {submitting
                ? "Saving..."
                : editingOffer
                  ? "Update Offer"
                  : "Publish Offer"}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Storefront Homepage Popup Preview Modal */}
      <Dialog
        open={Boolean(previewOffer)}
        onClose={() => setPreviewOffer(null)}
        title="Storefront Homepage Popup Preview"
        className="max-w-md"
      >
        {previewOffer && (
          <div className="overflow-hidden rounded-2xl border border-border bg-surface text-center shadow-sm">
            {previewOffer.popupImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewOffer.popupImage}
                alt={previewOffer.popupTitle ?? previewOffer.title}
                className="h-44 w-full object-cover"
              />
            ) : (
              <div className="flex h-28 items-center justify-center bg-[#0f1115] text-white">
                <Sparkles className="h-10 w-10 text-brand" />
              </div>
            )}
            <div className="space-y-3 p-6">
              {previewOffer.badgeText && (
                <Badge variant="default">{previewOffer.badgeText}</Badge>
              )}
              <h3 className="text-xl font-bold text-foreground">
                {previewOffer.popupTitle || previewOffer.title}
              </h3>
              <p className="text-sm text-muted-foreground">
                {previewOffer.popupDescription || previewOffer.subtitle}
              </p>
              <Button className="w-full" type="button">
                {previewOffer.ctaText || "Shop Now"}
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      <ConfirmDialog
        open={Boolean(confirmDeleteOffer)}
        onClose={() => {
          if (!deletingOffer) setConfirmDeleteOffer(null);
        }}
        onConfirm={() => {
          if (confirmDeleteOffer) void handleDelete(confirmDeleteOffer);
        }}
        loading={deletingOffer}
        title="Delete Auto Offer"
        description={
          confirmDeleteOffer
            ? `Permanently delete campaign offer "${confirmDeleteOffer.title}"?`
            : ""
        }
        confirmLabel="Delete Offer"
      />
    </div>
  );
}
