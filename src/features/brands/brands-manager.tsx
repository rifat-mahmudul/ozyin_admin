"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Edit3, Plus, Search, Tag, Trash2 } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ImageUploadField } from "@/components/shared/image-upload-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import {
  createBrand,
  deleteBrand,
  fetchBrands,
  updateBrand,
} from "@/services/catalog.service";
import type { BrandSummary } from "@/types/api";

const brandFormSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  slug: z.string().trim().max(120).optional(),
  description: z.string().trim().max(1000).optional(),
  isActive: z.boolean(),
});

type BrandFormValues = z.infer<typeof brandFormSchema>;

export function BrandsManager() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [includeInactive, setIncludeInactive] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BrandSummary | null>(null);
  const [logoState, setLogoState] = useState<{
    url: string;
    publicId?: string;
  }>({ url: "" });
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmDeleteBrand, setConfirmDeleteBrand] =
    useState<BrandSummary | null>(null);

  const brandsQuery = useQuery({
    queryKey: ["admin", "brands", { page, search, includeInactive }],
    queryFn: () =>
      fetchBrands({
        page,
        limit: 20,
        search: search.trim() || undefined,
        includeInactive,
      }),
  });

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<BrandFormValues>({
    resolver: zodResolver(brandFormSchema),
    defaultValues: {
      name: "",
      slug: "",
      description: "",
      isActive: true,
    },
  });

  const openCreateModal = () => {
    setEditing(null);
    setFormError(null);
    setLogoState({ url: "" });
    reset({ name: "", slug: "", description: "", isActive: true });
    setModalOpen(true);
  };

  const openEditModal = (brand: BrandSummary) => {
    setEditing(brand);
    setFormError(null);
    setLogoState({
      url: brand.logo ?? "",
      publicId: brand.logoPublicId ?? undefined,
    });
    reset({
      name: brand.name,
      slug: brand.slug,
      description: brand.description ?? "",
      isActive: brand.isActive,
    });
    setModalOpen(true);
  };

  const invalidateBrands = async () => {
    await queryClient.invalidateQueries({ queryKey: ["admin", "brands"] });
    await queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
  };

  const deleteMutation = useMutation({
    mutationFn: deleteBrand,
    onSuccess: async () => {
      setActionError(null);
      await invalidateBrands();
    },
    onError: (error) => {
      setActionError(
        error instanceof ApiClientError
          ? error.message
          : "Unable to delete brand.",
      );
    },
  });

  const onSubmit = async (values: BrandFormValues) => {
    setFormError(null);
    try {
      const payload = {
        name: values.name,
        slug: values.slug?.trim() || undefined,
        description: values.description?.trim() || (editing ? null : undefined),
        logo: logoState.url.trim() || (editing ? null : undefined),
        logoPublicId:
          logoState.publicId ??
          (editing ? null : undefined),
        isActive: values.isActive,
      };

      if (editing) {
        await updateBrand(editing.id, payload);
      } else {
        await createBrand(payload);
      }

      await invalidateBrands();
      setModalOpen(false);
    } catch (error) {
      setFormError(
        error instanceof ApiClientError
          ? error.message
          : "Failed to save brand.",
      );
    }
  };

  const brands = brandsQuery.data?.items ?? [];

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Brands
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage electronics &amp; accessories manufacturers carried on OZYIN.
          </p>
        </div>
        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          New Brand
        </Button>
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

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <Input
              placeholder="Search brands..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-9"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-zinc-600 cursor-pointer">
            <input
              type="checkbox"
              checked={includeInactive}
              onChange={(e) => {
                setIncludeInactive(e.target.checked);
                setPage(1);
              }}
              className="h-4 w-4 rounded border-border accent-brand"
            />
            Show inactive brands
          </label>
        </CardHeader>

        <CardContent className="p-0">
          {brandsQuery.isLoading ? (
            <div className="p-5">
              <TableRowsSkeleton rows={6} cols={5} />
            </div>
          ) : brands.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-muted text-zinc-500">
                <Tag className="h-5 w-5" />
              </div>
              <CardTitle>No brands found</CardTitle>
              <p className="text-xs text-muted-foreground">
                Add brands such as CYXG, Anker, Logitech, or Baseus.
              </p>
            </div>
          ) : (
            <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Brand</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Products</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {brands.map((brand) => (
                  <TableRow key={brand.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        {brand.logo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={brand.logo}
                            alt={brand.name}
                            className="h-9 w-9 rounded-lg border border-border object-contain bg-white p-0.5"
                          />
                        ) : (
                          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-muted text-zinc-400">
                            <Tag className="h-4 w-4" />
                          </div>
                        )}
                        <div>
                          <p className="font-medium text-foreground">
                            {brand.name}
                          </p>
                          <p className="font-mono text-xs text-muted-foreground">
                            /{brand.slug}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="max-w-xs truncate text-xs text-zinc-600">
                      {brand.description || "—"}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {brand._count.products}
                    </TableCell>
                    <TableCell>
                      <Badge variant={brand.isActive ? "success" : "neutral"}>
                        {brand.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditModal(brand)}
                          aria-label={`Edit ${brand.name}`}
                        >
                          <Edit3 className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={deleteMutation.isPending}
                          onClick={() => setConfirmDeleteBrand(brand)}
                          aria-label={`Delete ${brand.name}`}
                        >
                          <Trash2 className="h-4 w-4 text-red-600" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {brandsQuery.data?.meta && brandsQuery.data.meta.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
                <span>
                  Page {brandsQuery.data.meta.page} of{" "}
                  {brandsQuery.data.meta.totalPages} (
                  {brandsQuery.data.meta.total} total)
                </span>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={page >= brandsQuery.data.meta.totalPages}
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

      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Brand" : "Create Brand"}
        description="Leave slug empty to auto-generate a URL-safe slug from the brand name."
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {formError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="brand-name">Brand Name</Label>
              <Input
                id="brand-name"
                placeholder="e.g. CYXG"
                {...register("name")}
              />
              {errors.name && (
                <p className="text-xs text-red-600">{errors.name.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="brand-slug">Slug (optional)</Label>
              <Input
                id="brand-slug"
                placeholder="cyxg"
                className="font-mono text-xs"
                {...register("slug")}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="brand-desc">Description</Label>
            <Controller
              name="description"
              control={control}
              render={({ field }) => (
                <RichTextEditor
                  id="brand-desc"
                  compact
                  outputFormat="text"
                  maxLength={1000}
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  placeholder="About this brand..."
                />
              )}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Brand Logo</Label>
            <ImageUploadField
              folder="brands"
              value={logoState.url}
              publicId={logoState.publicId}
              onChange={setLogoState}
            />
          </div>

          <label className="flex items-center gap-2 text-sm font-medium text-foreground cursor-pointer">
            <input
              type="checkbox"
              {...register("isActive")}
              className="h-4 w-4 rounded border-border accent-brand"
            />
            Active (visible on storefront)
          </label>

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? "Saving..."
                : editing
                  ? "Save Changes"
                  : "Create Brand"}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(confirmDeleteBrand)}
        onClose={() => setConfirmDeleteBrand(null)}
        onConfirm={() => {
          if (!confirmDeleteBrand) return;
          deleteMutation.mutate(confirmDeleteBrand.id, {
            onSettled: () => setConfirmDeleteBrand(null),
          });
        }}
        title="Delete Brand"
        description={`Delete brand "${confirmDeleteBrand?.name ?? ""}"? Products using it will become unbranded.`}
        confirmLabel="Delete Brand"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
