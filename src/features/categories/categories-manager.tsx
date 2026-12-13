"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Edit3,
  FolderTree,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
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
import {
  createCategory,
  deleteCategory,
  fetchCategories,
  updateCategory,
} from "@/services/catalog.service";
import type { CategorySummary } from "@/types/api";

const categoryFormSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  slug: z.string().trim().max(120).optional(),
  description: z.string().trim().max(1000).optional(),
  metaTitle: z.string().trim().max(160).optional(),
  metaDescription: z.string().trim().max(320).optional(),
  parentId: z.string().optional(),
  sortOrder: z.number().int().min(0).max(10000),
  isActive: z.boolean(),
});

type CategoryFormValues = z.infer<typeof categoryFormSchema>;

export function CategoriesManager() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [includeInactive, setIncludeInactive] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CategorySummary | null>(null);
  const [imageState, setImageState] = useState<{
    url: string;
    publicId?: string;
  }>({ url: "" });
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmDeleteCategory, setConfirmDeleteCategory] =
    useState<CategorySummary | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ["admin", "categories", { page, search, includeInactive }],
    queryFn: () =>
      fetchCategories({
        page,
        limit: 20,
        search: search.trim() || undefined,
        includeInactive,
      }),
  });

  const allCategoriesQuery = useQuery({
    queryKey: ["admin", "categories", "all-options"],
    queryFn: () => fetchCategories({ limit: 100, includeInactive: true }),
  });

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: {
      name: "",
      slug: "",
      description: "",
      metaTitle: "",
      metaDescription: "",
      parentId: "",
      sortOrder: 0,
      isActive: true,
    },
  });

  const openCreateModal = () => {
    setEditing(null);
    setFormError(null);
    setImageState({ url: "" });
    reset({
      name: "",
      slug: "",
      description: "",
      metaTitle: "",
      metaDescription: "",
      parentId: "",
      sortOrder: 0,
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEditModal = (category: CategorySummary) => {
    setEditing(category);
    setFormError(null);
    setImageState({
      url: category.image ?? "",
      publicId: category.imagePublicId ?? undefined,
    });
    reset({
      name: category.name,
      slug: category.slug,
      description: category.description ?? "",
      metaTitle: category.metaTitle ?? "",
      metaDescription: category.metaDescription ?? "",
      parentId: category.parentId ?? "",
      sortOrder: category.sortOrder,
      isActive: category.isActive,
    });
    setModalOpen(true);
  };

  const invalidateCategories = async () => {
    await queryClient.invalidateQueries({ queryKey: ["admin", "categories"] });
    await queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
  };

  const deleteMutation = useMutation({
    mutationFn: deleteCategory,
    onSuccess: async () => {
      setActionError(null);
      await invalidateCategories();
    },
    onError: (error) => {
      setActionError(
        error instanceof ApiClientError
          ? error.message
          : "Unable to delete category.",
      );
    },
  });

  const onSubmit = async (values: CategoryFormValues) => {
    setFormError(null);
    try {
      const payload = {
        name: values.name,
        slug: values.slug?.trim() || undefined,
        description: values.description?.trim() || (editing ? null : undefined),
        metaTitle: values.metaTitle?.trim() || (editing ? null : undefined),
        metaDescription:
          values.metaDescription?.trim() || (editing ? null : undefined),
        parentId: values.parentId ? values.parentId : null,
        sortOrder: values.sortOrder,
        isActive: values.isActive,
        image: imageState.url.trim() || (editing ? null : undefined),
        imagePublicId:
          imageState.publicId ??
          (editing ? null : undefined),
      };

      if (editing) {
        await updateCategory(editing.id, payload);
      } else {
        await createCategory(payload);
      }

      await invalidateCategories();
      setModalOpen(false);
    } catch (error) {
      setFormError(
        error instanceof ApiClientError
          ? error.message
          : "Failed to save category.",
      );
    }
  };

  const categories = categoriesQuery.data?.items ?? [];
  const parentOptions = (allCategoriesQuery.data?.items ?? []).filter(
    (c) => c.id !== editing?.id,
  );

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Categories
          </h1>
          <p className="text-sm text-muted-foreground">
            Organize gadgets into parent &amp; child categories for navigation
            and filtering.
          </p>
        </div>
        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          New Category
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
              placeholder="Search categories..."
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
            Show inactive categories
          </label>
        </CardHeader>

        <CardContent className="p-0">
          {categoriesQuery.isLoading ? (
            <div className="p-5">
              <TableRowsSkeleton rows={6} cols={5} />
            </div>
          ) : categories.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-muted text-zinc-500">
                <FolderTree className="h-5 w-5" />
              </div>
              <CardTitle>No categories found</CardTitle>
              <p className="text-xs text-muted-foreground">
                Create your first gadget category (e.g. Wireless Earbuds,
                Mechanical Keyboards).
              </p>
            </div>
          ) : (
            <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Category</TableHead>
                  <TableHead>Parent</TableHead>
                  <TableHead>Products</TableHead>
                  <TableHead>Sort</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.map((cat) => (
                  <TableRow key={cat.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        {cat.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={cat.image}
                            alt={cat.name}
                            className="h-9 w-9 rounded-lg border border-border object-cover"
                          />
                        ) : (
                          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-muted text-zinc-400">
                            <FolderTree className="h-4 w-4" />
                          </div>
                        )}
                        <div>
                          <p className="font-medium text-foreground">
                            {cat.name}
                          </p>
                          <p className="font-mono text-xs text-muted-foreground">
                            /{cat.slug}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-zinc-600">
                      {cat.parent ? cat.parent.name : "—"}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {cat._count.products}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {cat.sortOrder}
                    </TableCell>
                    <TableCell>
                      <Badge variant={cat.isActive ? "success" : "neutral"}>
                        {cat.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditModal(cat)}
                          aria-label={`Edit ${cat.name}`}
                        >
                          <Edit3 className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={deleteMutation.isPending}
                          onClick={() => setConfirmDeleteCategory(cat)}
                          aria-label={`Delete ${cat.name}`}
                        >
                          <Trash2 className="h-4 w-4 text-red-600" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {categoriesQuery.data?.meta &&
              categoriesQuery.data.meta.totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
                  <span>
                    Page {categoriesQuery.data.meta.page} of{" "}
                    {categoriesQuery.data.meta.totalPages} (
                    {categoriesQuery.data.meta.total} total)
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
                      disabled={page >= categoriesQuery.data.meta.totalPages}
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
        title={editing ? "Edit Category" : "Create Category"}
        description="Leave slug empty to auto-generate a URL-safe slug from the category name."
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {formError}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="cat-name">Category Name</Label>
            <Input
              id="cat-name"
              placeholder="e.g. Wireless Earbuds"
              {...register("name")}
            />
            {errors.name && (
              <p className="text-xs text-red-600">{errors.name.message}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cat-slug">Slug (optional)</Label>
              <Input
                id="cat-slug"
                placeholder="wireless-earbuds"
                className="font-mono text-xs"
                {...register("slug")}
              />
              {errors.slug && (
                <p className="text-xs text-red-600">{errors.slug.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cat-sort">Sort Order</Label>
              <Input
                id="cat-sort"
                type="number"
                min={0}
                {...register("sortOrder", {
                  setValueAs: (v) => (v === "" ? 0 : Number(v)),
                })}
              />
              {errors.sortOrder && (
                <p className="text-xs text-red-600">
                  {errors.sortOrder.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cat-parent">Parent Category</Label>
            <Select id="cat-parent" {...register("parentId")}>
              <option value="">None (Top-level category)</option>
              {parentOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cat-desc">Description</Label>
            <Controller
              name="description"
              control={control}
              render={({ field }) => (
                <RichTextEditor
                  id="cat-desc"
                  compact
                  outputFormat="text"
                  maxLength={1000}
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  placeholder="Short description for storefront SEO..."
                />
              )}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cat-meta-title">SEO Meta Title</Label>
              <Input
                id="cat-meta-title"
                placeholder="Category SEO headline"
                {...register("metaTitle")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cat-meta-desc">SEO Meta Description</Label>
              <Input
                id="cat-meta-desc"
                placeholder="Category Google search summary"
                {...register("metaDescription")}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Category Image</Label>
            <ImageUploadField
              folder="categories"
              value={imageState.url}
              publicId={imageState.publicId}
              onChange={setImageState}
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
                  : "Create Category"}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(confirmDeleteCategory)}
        onClose={() => setConfirmDeleteCategory(null)}
        onConfirm={() => {
          if (!confirmDeleteCategory) return;
          deleteMutation.mutate(confirmDeleteCategory.id, {
            onSettled: () => setConfirmDeleteCategory(null),
          });
        }}
        title="Delete Category"
        description={`Delete category "${confirmDeleteCategory?.name ?? ""}"? This cannot be undone.`}
        confirmLabel="Delete Category"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
