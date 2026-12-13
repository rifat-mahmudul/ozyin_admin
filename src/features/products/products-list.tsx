"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Package,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { TableEmptyState, TableErrorState } from "@/components/shared/data-state";
import { SearchInput } from "@/components/shared/search-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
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
import { formatBdt } from "@/lib/utils";
import {
  bulkUpdateProductStatus,
  deleteProduct,
  fetchBrands,
  fetchCategories,
  fetchProducts,
} from "@/services/catalog.service";
import type { ProductStatus, ProductSummary } from "@/types/api";

function getStatusVariant(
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

export function ProductsList() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ProductStatus | "">("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [brandFilter, setBrandFilter] = useState("");
  const [sortBy, setSortBy] = useState("best_selling");
  const [actionError, setActionError] = useState<string | null>(null);
  const [bulkFeedback, setBulkFeedback] = useState<{
    type: "success" | "warning" | "error";
    text: string;
  } | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const isMounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const [confirmDeleteProduct, setConfirmDeleteProduct] =
    useState<ProductSummary | null>(null);

  const productsQuery = useQuery({
    queryKey: [
      "admin",
      "products",
      {
        page,
        search,
        statusFilter,
        categoryFilter,
        brandFilter,
        sortBy,
      },
    ],
    queryFn: () =>
      fetchProducts({
        page,
        limit: 15,
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        category: categoryFilter || undefined,
        brand: brandFilter || undefined,
        sortBy,
      }),
  });

  const categoriesQuery = useQuery({
    queryKey: ["admin", "categories", "filter-options"],
    queryFn: () => fetchCategories({ limit: 100, includeInactive: true }),
  });

  const brandsQuery = useQuery({
    queryKey: ["admin", "brands", "filter-options"],
    queryFn: () => fetchBrands({ limit: 100, includeInactive: true }),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteProduct,
    onSuccess: async () => {
      setConfirmDeleteProduct(null);
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
    },
    onError: (error) => {
      setConfirmDeleteProduct(null);
      setActionError(
        error instanceof ApiClientError
          ? error.message
          : "Failed to delete product.",
      );
    },
  });

  const bulkStatusMutation = useMutation({
    mutationFn: bulkUpdateProductStatus,
    onSuccess: async (result, variables) => {
      setSelectedIds([]);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "products"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "overview"] }),
      ]);
      if (result.failed.length === 0) {
        setBulkFeedback({
          type: "success",
          text: `Updated ${result.updatedCount} product(s) to ${variables.status}.`,
        });
      } else {
        setBulkFeedback({
          type: result.updatedCount > 0 ? "warning" : "error",
          text: `Updated ${result.updatedCount} product(s). ${result.failed.length} skipped (${result.failed[0].reason}).`,
        });
      }
    },
    onError: (error) => {
      setBulkFeedback({
        type: "error",
        text:
          error instanceof ApiClientError
            ? error.message
            : "Bulk status update failed.",
      });
    },
  });

  const products = useMemo(
    () => productsQuery.data?.items ?? [],
    [productsQuery.data?.items],
  );
  const meta = productsQuery.data?.meta;

  const visibleSelectedIds = useMemo(
    () => selectedIds.filter((id) => products.some((p) => p.id === id)),
    [selectedIds, products],
  );

  const allPageSelected =
    products.length > 0 && visibleSelectedIds.length === products.length;

  const toggleAllOnPage = () => {
    if (allPageSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(products.map((p) => p.id));
    }
  };

  const toggleProductSelection = (productId: string) => {
    setSelectedIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId],
    );
  };

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Products
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage gadget listings, SKUs, BDT pricing, variants, and gallery
            images.
          </p>
        </div>

        <Link href="/admin/products/new">
          <Button>
            <Plus className="h-4 w-4" />
            New Product
          </Button>
        </Link>
      </div>

      {actionError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {actionError}
          </span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-xs font-medium underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {bulkFeedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            bulkFeedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : bulkFeedback.type === "warning"
                ? "border-amber-200 bg-amber-50 text-amber-800"
                : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {bulkFeedback.text}
          </span>
          <button
            type="button"
            onClick={() => setBulkFeedback(null)}
            className="text-xs font-medium underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <Card>
        <CardHeader className="space-y-3">
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
            <SearchInput
              containerClassName="lg:col-span-2"
              placeholder="Search products by name, slug or SKU..."
              value={searchInput}
              onChange={(val) => setSearchInput(val)}
              onClear={() => {
                setSearch("");
                setPage(1);
              }}
            />

            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as ProductStatus | "");
                setPage(1);
              }}
              aria-label="Filter by status"
            >
              <option value="">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="DRAFT">Draft</option>
              <option value="ARCHIVED">Archived</option>
            </Select>

            <Select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by category"
            >
              <option value="">All categories</option>
              {(categoriesQuery.data?.items ?? []).map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </Select>

            <div className="flex gap-2">
              <Select
                value={brandFilter}
                onChange={(e) => {
                  setBrandFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by brand"
              >
                <option value="">All brands</option>
                {(brandsQuery.data?.items ?? []).map((brand) => (
                  <option key={brand.id} value={brand.id}>
                    {brand.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              {meta ? `${meta.total} total products` : "Loading catalog..."}
            </span>
            <div className="flex items-center gap-2">
              <span>Sort:</span>
              <Select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setPage(1);
                }}
                className="h-8 w-44 text-xs"
              >
                <option value="best_selling">Best selling</option>
                <option value="trending">Selling Algorithm (Trending)</option>
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="name_asc">Name: A to Z</option>
              </Select>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {productsQuery.isLoading ? (
            <TableRowsSkeleton rows={5} cols={7} />
          ) : productsQuery.isError ? (
            <TableErrorState
              message={
                productsQuery.error instanceof ApiClientError
                  ? productsQuery.error.message
                  : "Unable to load products catalog."
              }
              onRetry={() => productsQuery.refetch()}
              retrying={productsQuery.isFetching}
            />
          ) : products.length === 0 ? (
            <TableEmptyState
              icon={<Package className="h-5 w-5" />}
              title={
                search || statusFilter || categoryFilter || brandFilter
                  ? "No products match your filters"
                  : "Your catalog has no products yet"
              }
              description={
                search || statusFilter || categoryFilter || brandFilter
                  ? "Adjust or clear filters to see more products."
                  : "Create a product listing with variants and BDT pricing to get started."
              }
              hasFilters={Boolean(
                search || statusFilter || categoryFilter || brandFilter,
              )}
              onResetFilters={() => {
                setSearchInput("");
                setSearch("");
                setStatusFilter("");
                setCategoryFilter("");
                setBrandFilter("");
                setPage(1);
              }}
              action={
                <Link href="/admin/products/new">
                  <Button size="sm">
                    <Plus className="h-4 w-4" />
                    Create Product
                  </Button>
                </Link>
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <input
                      type="checkbox"
                      checked={allPageSelected}
                      onChange={toggleAllOnPage}
                      aria-label="Select all products on page"
                      className="h-4 w-4 cursor-pointer accent-brand"
                    />
                  </TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead>Category / Brand</TableHead>
                  <TableHead>Price (BDT)</TableHead>
                  <TableHead>Variants &amp; Stock</TableHead>
                  <TableHead>Fulfillment</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((product) => {
                  const staticImages = product.images.filter(
                    (i) => i.mediaType !== "VIDEO",
                  );
                  const primaryImage =
                    staticImages.find((i) => i.isPrimary) ?? staticImages[0];

                  return (
                    <TableRow
                      key={product.id}
                      data-selected={visibleSelectedIds.includes(product.id)}
                      className={
                        visibleSelectedIds.includes(product.id)
                          ? "bg-brand-soft/35"
                          : undefined
                      }
                    >
                      <TableCell>
                        <input
                          type="checkbox"
                          checked={visibleSelectedIds.includes(product.id)}
                          onChange={() => toggleProductSelection(product.id)}
                          aria-label={`Select ${product.name}`}
                          className="h-4 w-4 cursor-pointer accent-brand"
                        />
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          {primaryImage ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={primaryImage.url}
                              alt={primaryImage.altText ?? product.name}
                              className="h-10 w-10 rounded-lg border border-border object-cover bg-white"
                            />
                          ) : (
                            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface-muted text-zinc-400">
                              <Package className="h-4 w-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <Link
                              href={`/admin/products/${product.id}`}
                              className="font-medium text-foreground hover:text-brand hover:underline"
                            >
                              {product.name}
                            </Link>
                            <p className="truncate font-mono text-xs text-muted-foreground">
                              /{product.slug}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm text-foreground">
                          {product.category?.name ?? "—"}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {product.brand?.name ?? "No brand"}
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-sm font-medium tabular-nums">
                        {formatBdt(product.minPrice)}
                      </TableCell>
                      <TableCell>
                        <div className="text-sm text-foreground">
                          {product.variants.length}{" "}
                          {product.variants.length === 1
                            ? "variant"
                            : "variants"}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {product.inStock ? "In stock" : "Out of stock"} ·{" "}
                          <span className="font-mono font-semibold text-foreground">
                            {product.salesCount ?? 0} sold
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="neutral">
                          {product.fulfillmentType}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={getStatusVariant(product.status)}>
                          {product.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <Link href={`/admin/products/${product.id}`}>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Edit ${product.name}`}
                            >
                              <Edit3 className="h-4 w-4" />
                            </Button>
                          </Link>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={deleteMutation.isPending}
                            onClick={() => setConfirmDeleteProduct(product)}
                            aria-label={`Delete ${product.name}`}
                          >
                            <Trash2 className="h-4 w-4 text-red-600" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>

        {meta && meta.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-border px-5 py-3 text-xs text-muted-foreground">
            <span>
              Page {meta.page} of {meta.totalPages}
            </span>
            <div className="flex items-center gap-2">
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

      <ConfirmDialog
        open={Boolean(confirmDeleteProduct)}
        onClose={() => {
          if (!deleteMutation.isPending) setConfirmDeleteProduct(null);
        }}
        onConfirm={() => {
          if (confirmDeleteProduct) {
            deleteMutation.mutate(confirmDeleteProduct.id);
          }
        }}
        loading={deleteMutation.isPending}
        title="Delete Product"
        description={
          confirmDeleteProduct
            ? `Permanently delete "${confirmDeleteProduct.name}" and all its variants?`
            : ""
        }
        confirmLabel="Delete Product"
      />

      {visibleSelectedIds.length > 0 &&
        isMounted &&
        createPortal(
          <div className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-4 lg:pl-[272px] print:hidden">
            <div className="animate-modal-pop pointer-events-auto flex w-full max-w-2xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-950/95 px-4 py-3 text-white shadow-2xl backdrop-blur-md">
              <div className="flex items-center gap-2.5">
                <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-brand px-2 font-mono text-xs font-bold text-white">
                  {visibleSelectedIds.length}
                </span>
                <span className="text-xs font-medium text-zinc-200">
                  selected product{visibleSelectedIds.length > 1 ? "s" : ""}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { status: "ACTIVE", label: "Publish" },
                    { status: "DRAFT", label: "Set Draft" },
                    { status: "ARCHIVED", label: "Archive" },
                  ] as const
                ).map((action) => (
                  <Button
                    key={action.status}
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={bulkStatusMutation.isPending}
                    onClick={() =>
                      bulkStatusMutation.mutate({
                        productIds: visibleSelectedIds,
                        status: action.status,
                      })
                    }
                    className="h-8 border-zinc-700 bg-zinc-800/90 text-xs text-white hover:bg-brand hover:text-white"
                  >
                    {action.label}
                  </Button>
                ))}
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  aria-label="Clear selection"
                  className="ml-1 inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
