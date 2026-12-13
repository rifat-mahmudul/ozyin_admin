"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Edit3,
  ExternalLink,
  Image as ImageIcon,
  Layers,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { TableEmptyState, TableErrorState } from "@/components/shared/data-state";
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
import { ApiClientError } from "@/lib/api-client";
import { cn, formatBdt } from "@/lib/utils";
import {
  createAdminBanner,
  deleteAdminBanner,
  fetchAdminBanners,
  updateAdminBanner,
} from "@/services/banners.service";
import { fetchProducts } from "@/services/catalog.service";
import type { BannerSlot, HeroBannerRecord } from "@/types/api";

const SLOT_META: Record<
  BannerSlot,
  { label: string; sizeHint: string; shortLabel: string }
> = {
  MAIN: {
    label: "1. Large Left Banner (Main Slider)",
    sizeHint: "Recommended: 1200 × 640px (Landscape / Wide)",
    shortLabel: "Large Main",
  },
  SIDE_TOP: {
    label: "2. Small Right Top Banner",
    sizeHint: "Recommended: 640 × 310px (Wide Card)",
    shortLabel: "Small Top",
  },
  SIDE_BOTTOM: {
    label: "3. Small Right Bottom Banner",
    sizeHint: "Recommended: 640 × 310px (Wide Card)",
    shortLabel: "Small Bottom",
  },
};

export function BannersManager() {
  const queryClient = useQueryClient();

  const [slotFilter, setSlotFilter] = useState<"" | BannerSlot>("");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<HeroBannerRecord | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<HeroBannerRecord | null>(
    null,
  );

  const [slot, setSlot] = useState<BannerSlot>("MAIN");
  const [title, setTitle] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imagePublicId, setImagePublicId] = useState<string | undefined>(
    undefined,
  );
  const [productId, setProductId] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [isActive, setIsActive] = useState(true);

  const bannersQuery = useQuery({
    queryKey: ["admin", "banners", slotFilter],
    queryFn: () =>
      fetchAdminBanners(slotFilter ? { slot: slotFilter } : undefined),
  });

  const allBannersQuery = useQuery({
    queryKey: ["admin", "banners", "all-preview"],
    queryFn: () => fetchAdminBanners({ isActive: "true" }),
  });

  const productsQuery = useQuery({
    queryKey: ["admin", "banner-products"],
    queryFn: () => fetchProducts({ limit: 100, status: "ACTIVE" }),
    staleTime: 60 * 1000,
  });

  const allProducts = useMemo(
    () => productsQuery.data?.items ?? [],
    [productsQuery.data?.items],
  );

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return allProducts;
    return allProducts.filter(
      (p) =>
        p.name.toLowerCase().includes(q) || p.slug.toLowerCase().includes(q),
    );
  }, [allProducts, productSearch]);

  const selectedProduct = useMemo(
    () => allProducts.find((p) => p.id === productId) ?? null,
    [allProducts, productId],
  );

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        slot,
        title: title.trim() || null,
        imageUrl: imageUrl.trim(),
        imagePublicId: imagePublicId ?? null,
        productId,
        sortOrder: Number(sortOrder) || 0,
        isActive,
      };
      if (editing) {
        return updateAdminBanner(editing.id, payload);
      }
      return createAdminBanner(payload);
    },
    onSuccess: () => {
      setModalOpen(false);
      setFeedback({
        type: "success",
        text: editing
          ? "Hero banner updated and synced to storefront."
          : "New hero banner published to storefront.",
      });
      void queryClient.invalidateQueries({ queryKey: ["admin", "banners"] });
    },
    onError: (err) => {
      setFeedback({
        type: "error",
        text:
          err instanceof ApiClientError
            ? err.message
            : "Could not save hero banner.",
      });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, next }: { id: string; next: boolean }) =>
      updateAdminBanner(id, { isActive: next }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "banners"] });
    },
    onError: (err) => {
      setFeedback({
        type: "error",
        text:
          err instanceof ApiClientError
            ? err.message
            : "Failed to toggle banner status.",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAdminBanner,
    onSuccess: () => {
      setConfirmDelete(null);
      setFeedback({ type: "success", text: "Banner deleted." });
      void queryClient.invalidateQueries({ queryKey: ["admin", "banners"] });
    },
    onError: (err) => {
      setConfirmDelete(null);
      setFeedback({
        type: "error",
        text:
          err instanceof ApiClientError
            ? err.message
            : "Failed to delete banner.",
      });
    },
  });

  const openCreate = (presetSlot: BannerSlot = "MAIN") => {
    setEditing(null);
    setSlot(presetSlot);
    setTitle("");
    setImageUrl("");
    setImagePublicId(undefined);
    setProductId(allProducts[0]?.id ?? "");
    setProductSearch("");
    setSortOrder("0");
    setIsActive(true);
    setModalOpen(true);
  };

  const openEdit = (banner: HeroBannerRecord) => {
    setEditing(banner);
    setSlot(banner.slot);
    setTitle(banner.title ?? "");
    setImageUrl(banner.imageUrl);
    setImagePublicId(banner.imagePublicId ?? undefined);
    setProductId(banner.productId);
    setProductSearch("");
    setSortOrder(String(banner.sortOrder));
    setIsActive(banner.isActive);
    setModalOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!imageUrl.trim() || !productId) {
      setFeedback({
        type: "error",
        text: "Upload a banner image and select a target product first.",
      });
      return;
    }
    saveMutation.mutate();
  };

  const banners = bannersQuery.data ?? [];
  const activePreviewBanners = allBannersQuery.data ?? [];
  const mainSlides = activePreviewBanners.filter((b) => b.slot === "MAIN");
  const sideTopSlides = activePreviewBanners.filter(
    (b) => b.slot === "SIDE_TOP",
  );
  const sideBottomSlides = activePreviewBanners.filter(
    (b) => b.slot === "SIDE_BOTTOM",
  );
  const mainBanner = mainSlides[0] ?? null;

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={cn(
            "flex items-center justify-between rounded-xl border px-4 py-3 text-xs font-medium",
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700",
          )}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Live 3-Slot Storefront Preview */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Layers className="h-4 w-4 text-brand" />
              Storefront 3-Banner Hero Preview
            </CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              Upload multiple banners under any slot — each slot auto-slides independently on the storefront and links directly to its chosen product.
            </p>
          </div>

          <Button type="button" onClick={() => openCreate("MAIN")}>
            <Plus className="h-4 w-4" />
            Upload Banner
          </Button>
        </CardHeader>

        <CardContent>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
            {/* Slot 1: MAIN */}
            <div className="group relative flex min-h-[240px] flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-border bg-surface-subtle transition-all hover:border-brand lg:col-span-8">
              {mainBanner ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={mainBanner.imageUrl}
                    alt={mainBanner.title ?? mainBanner.product.name}
                    className="h-full max-h-[280px] w-full object-cover"
                  />
                  <div className="absolute top-3 left-3 flex items-center gap-2">
                    <Badge className="bg-carbon/85 text-white">
                      MAIN • {mainSlides.length} slide
                      {mainSlides.length > 1 ? "s" : ""}
                    </Badge>
                  </div>
                  <div className="absolute right-3 bottom-3 left-3 flex items-center justify-between gap-2 rounded-xl bg-carbon/85 px-3 py-2 text-xs text-white backdrop-blur-xs">
                    <button
                      type="button"
                      onClick={() => openEdit(mainBanner)}
                      className="truncate font-semibold hover:text-brand cursor-pointer text-left"
                    >
                      Slide #1 → {mainBanner.product.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => openCreate("MAIN")}
                      className="shrink-0 rounded-lg bg-brand px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-brand-hover cursor-pointer"
                    >
                      + Add Slide
                    </button>
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => openCreate("MAIN")}
                  className="flex h-full w-full flex-col items-center justify-center p-6 text-center cursor-pointer"
                >
                  <ImageIcon className="mx-auto h-8 w-8 text-zinc-400 group-hover:text-brand" />
                  <p className="mt-2 text-sm font-semibold text-foreground">
                    1. Large Main Banner (Click to Add Slide)
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {SLOT_META.MAIN.sizeHint}
                  </p>
                </button>
              )}
            </div>

            {/* Slots 2 & 3 */}
            <div className="grid gap-3 lg:col-span-4">
              {(
                [
                  { slotKey: "SIDE_TOP" as const, slides: sideTopSlides },
                  { slotKey: "SIDE_BOTTOM" as const, slides: sideBottomSlides },
                ] as const
              ).map(({ slotKey, slides }) => {
                const lead = slides[0] ?? null;
                return (
                  <div
                    key={slotKey}
                    className="group relative flex min-h-[114px] flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-border bg-surface-subtle transition-all hover:border-brand"
                  >
                    {lead ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={lead.imageUrl}
                          alt={lead.title ?? lead.product.name}
                          className="h-full max-h-[134px] w-full object-cover"
                        />
                        <div className="absolute top-2 left-2">
                          <Badge className="bg-carbon/85 text-white text-[10px]">
                            {SLOT_META[slotKey].shortLabel} • {slides.length}{" "}
                            slide{slides.length > 1 ? "s" : ""}
                          </Badge>
                        </div>
                        <div className="absolute right-2 bottom-2 left-2 flex items-center justify-between gap-2 rounded-lg bg-carbon/85 px-2.5 py-1.5 text-[11px] text-white backdrop-blur-xs">
                          <button
                            type="button"
                            onClick={() => openEdit(lead)}
                            className="truncate font-semibold hover:text-brand cursor-pointer text-left"
                          >
                            Slide #1 → {lead.product.name}
                          </button>
                          <button
                            type="button"
                            onClick={() => openCreate(slotKey)}
                            className="shrink-0 rounded bg-brand px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-brand-hover cursor-pointer"
                          >
                            + Add
                          </button>
                        </div>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openCreate(slotKey)}
                        className="flex h-full w-full flex-col items-center justify-center p-4 text-center cursor-pointer"
                      >
                        <p className="text-xs font-semibold text-foreground">
                          + Add {SLOT_META[slotKey].shortLabel} Banner
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {SLOT_META[slotKey].sizeHint}
                        </p>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Banners Table */}
      <Card>
        <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-3">
          <CardTitle className="text-base">
            All Uploaded Banners ({banners.length})
          </CardTitle>

          <Select
            value={slotFilter}
            onChange={(e) => setSlotFilter(e.target.value as "" | BannerSlot)}
            className="w-52"
          >
            <option value="">All Hero Slots</option>
            <option value="MAIN">Large Left Banner (MAIN)</option>
            <option value="SIDE_TOP">Small Right Top (SIDE_TOP)</option>
            <option value="SIDE_BOTTOM">Small Right Bottom (SIDE_BOTTOM)</option>
          </Select>
        </CardHeader>

        <CardContent className="p-0">
          {bannersQuery.isLoading ? (
            <div className="p-5">
              <TableRowsSkeleton rows={4} cols={5} />
            </div>
          ) : bannersQuery.isError ? (
            <div className="p-6">
              <TableErrorState onRetry={() => void bannersQuery.refetch()} />
            </div>
          ) : banners.length === 0 ? (
            <TableEmptyState
              title="No hero banners uploaded yet"
              description="Upload your designed banner images and link each one to a product."
              action={
                <Button type="button" size="sm" onClick={() => openCreate("MAIN")}>
                  <Plus className="h-4 w-4" />
                  Upload First Banner
                </Button>
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Banner Preview</TableHead>
                  <TableHead>Hero Slot</TableHead>
                  <TableHead>Linked Product</TableHead>
                  <TableHead>Order</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {banners.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="h-14 w-24 shrink-0 overflow-hidden rounded-lg border border-border bg-surface-muted">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={b.imageUrl}
                            alt={b.title ?? b.product.name}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <span className="max-w-[160px] truncate text-xs font-medium text-foreground">
                          {b.title || "Untitled Banner"}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={b.slot === "MAIN" ? "default" : "neutral"}>
                        {SLOT_META[b.slot].shortLabel}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="min-w-0">
                          <Link
                            href={`/admin/products/${b.product.id}`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-foreground hover:text-brand"
                          >
                            {b.product.name}
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            /products/{b.product.slug}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {b.sortOrder}
                    </TableCell>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() =>
                          toggleMutation.mutate({ id: b.id, next: !b.isActive })
                        }
                        className="cursor-pointer"
                      >
                        <Badge variant={b.isActive ? "success" : "neutral"}>
                          {b.isActive ? "Active" : "Hidden"}
                        </Badge>
                      </button>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => openEdit(b)}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setConfirmDelete(b)}
                          className="text-red-600 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Upload / Edit Modal */}
      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Hero Banner" : "Upload Hero Banner"}
        description="Customers clicking this banner will jump straight to the selected product details page."
        className="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Hero Banner Slot *</Label>
              <Select
                value={slot}
                onChange={(e) => setSlot(e.target.value as BannerSlot)}
              >
                <option value="MAIN">1. Large Left Banner (Main)</option>
                <option value="SIDE_TOP">2. Small Right Top Banner</option>
                <option value="SIDE_BOTTOM">3. Small Right Bottom Banner</option>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                {SLOT_META[slot].sizeHint}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label>Display Order (Slide Priority)</Label>
              <Input
                type="number"
                min={0}
                max={999}
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Banner Graphic Image *</Label>
            <ImageUploadField
              folder="banners"
              acceptMedia="image"
              value={imageUrl}
              publicId={imagePublicId}
              onChange={(next) => {
                setImageUrl(next.url);
                setImagePublicId(next.publicId);
              }}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Linked Product (Click Destination) *</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search active products..."
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                className="pl-9 text-xs"
              />
            </div>
            <Select
              required
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
            >
              <option value="" disabled>
                -- Choose product --
              </option>
              {filteredProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({formatBdt(p.minPrice)})
                </option>
              ))}
            </Select>
            {selectedProduct && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span className="truncate">
                  Clicking this banner navigates to{" "}
                  <strong className="font-mono">
                    /products/{selectedProduct.slug}
                  </strong>
                </span>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Alt Label / Note (optional)</Label>
            <Input
              maxLength={140}
              placeholder="e.g. Eid MacBook Pro Promo Banner"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-brand"
            />
            Publish banner live on storefront
          </label>

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending
                ? "Saving..."
                : editing
                  ? "Save Changes"
                  : "Publish Banner"}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) {
            deleteMutation.mutate(confirmDelete.id);
          }
        }}
        loading={deleteMutation.isPending}
        title="Delete Hero Banner?"
        description="This banner will immediately disappear from the customer storefront hero section."
        confirmLabel="Delete Banner"
        variant="danger"
      />
    </div>
  );
}
