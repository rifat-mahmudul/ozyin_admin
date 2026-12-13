"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Edit3,
  Plus,
  Star,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { ProductSeoCard } from "./product-seo-card";
import { z } from "zod";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { CopyButton } from "@/components/shared/copy-button";
import { WorkspaceSkeleton } from "@/components/ui/skeleton";
import {
  ImageUploadField,
  isVideoUrl,
  ProductMediaDropzone,
} from "@/components/shared/image-upload-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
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
  addProductImage,
  addProductVariant,
  deleteProduct,
  deleteProductImage,
  deleteProductVariant,
  fetchBrands,
  fetchCategories,
  fetchProductByIdentifier,
  updateProduct,
  updateProductImage,
  updateProductVariant,
} from "@/services/catalog.service";
import type { MediaKind, ProductVariantSummary } from "@/types/api";

const productUpdateSchema = z.object({
  name: z.string().trim().min(2).max(180),
  slug: z.string().trim().min(2).max(160),
  shortDescription: z.string().trim().max(500).optional(),
  description: z.string().trim().max(15000).optional(),
  status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]),
  fulfillmentType: z.enum(["SUPPLIER", "IN_HOUSE", "HYBRID"]),
  isFeatured: z.boolean(),
  categoryId: z.string().min(1),
  brandId: z.string().optional(),
  metaTitle: z.string().trim().max(160).optional(),
  metaDescription: z.string().trim().max(320).optional(),
  metaKeywords: z.string().trim().max(300).optional(),
  ogImage: z.string().trim().optional(),
});

type ProductUpdateValues = z.infer<typeof productUpdateSchema>;

const variantModalSchema = z.object({
  name: z.string().trim().min(1, "Variant name is required").max(120),
  sku: z.string().trim().min(2, "SKU is required").max(64),
  price: z
    .string()
    .trim()
    .regex(/^\d{1,10}(?:\.\d{1,2})?$/, "Invalid BDT price"),
  compareAtPrice: z.string().trim().optional(),
  costPrice: z.string().trim().optional(),
  image: z.string().trim().optional(),
  isDefault: z.boolean(),
  isActive: z.boolean(),
  quantity: z.number().int().min(0),
});

type VariantModalValues = z.infer<typeof variantModalSchema>;

export function ProductEditWorkspace() {
  const params = useParams<{ id: string }>();
  const productId = params.id;
  const router = useRouter();
  const queryClient = useQueryClient();

  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [variantModalOpen, setVariantModalOpen] = useState(false);
  const [editingVariant, setEditingVariant] =
    useState<ProductVariantSummary | null>(null);
  const [variantError, setVariantError] = useState<string | null>(null);
  const [confirmDeleteProduct, setConfirmDeleteProduct] = useState(false);
  const [confirmDeleteVariant, setConfirmDeleteVariant] =
    useState<ProductVariantSummary | null>(null);
  const [deletingVariant, setDeletingVariant] = useState(false);

  const productQuery = useQuery({
    queryKey: ["admin", "product", productId],
    queryFn: () => fetchProductByIdentifier(productId),
    enabled: Boolean(productId),
  });

  const categoriesQuery = useQuery({
    queryKey: ["admin", "categories", "select"],
    queryFn: () => fetchCategories({ limit: 100, includeInactive: true }),
  });

  const brandsQuery = useQuery({
    queryKey: ["admin", "brands", "select"],
    queryFn: () => fetchBrands({ limit: 100, includeInactive: true }),
  });

  const productForm = useForm<ProductUpdateValues>({
    resolver: zodResolver(productUpdateSchema),
  });
  const editName = useWatch({ control: productForm.control, name: "name" }) ?? "";
  const editSlug = useWatch({ control: productForm.control, name: "slug" }) ?? "";
  const editShort =
    useWatch({ control: productForm.control, name: "shortDescription" }) ?? "";
  const editMetaTitle =
    useWatch({ control: productForm.control, name: "metaTitle" }) ?? "";
  const editMetaDesc =
    useWatch({ control: productForm.control, name: "metaDescription" }) ?? "";
  const editMetaKeywords =
    useWatch({ control: productForm.control, name: "metaKeywords" }) ?? "";
  const editOgImage =
    useWatch({ control: productForm.control, name: "ogImage" }) ?? "";

  const variantForm = useForm<VariantModalValues>({
    resolver: zodResolver(variantModalSchema),
    defaultValues: {
      name: "",
      sku: "",
      price: "",
      compareAtPrice: "",
      costPrice: "",
      image: "",
      isDefault: false,
      isActive: true,
      quantity: 0,
    },
  });
  const variantImageValue =
    useWatch({ control: variantForm.control, name: "image" }) ?? "";

  const initializedProductIdRef = useRef<string | null>(null);

  useEffect(() => {
    const product = productQuery.data;
    if (!product || !categoriesQuery.isSuccess || !brandsQuery.isSuccess) return;

    const isSameProduct = initializedProductIdRef.current === product.id;
    if (isSameProduct && productForm.formState.isDirty) return;

    initializedProductIdRef.current = product.id;
    productForm.reset({
      name: product.name,
      slug: product.slug,
      shortDescription: product.shortDescription ?? "",
      description: product.description ?? "",
      status: product.status,
      fulfillmentType: product.fulfillmentType,
      isFeatured: product.isFeatured,
      categoryId: product.categoryId,
      brandId: product.brandId ?? "",
      metaTitle: product.metaTitle ?? "",
      metaDescription: product.metaDescription ?? "",
      metaKeywords: product.metaKeywords ?? "",
      ogImage: product.ogImage ?? "",
    });
  }, [
    productQuery.data,
    categoriesQuery.isSuccess,
    brandsQuery.isSuccess,
    productForm,
  ]);

  const invalidateProduct = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["admin", "product", productId],
      }),
      queryClient.invalidateQueries({ queryKey: ["admin", "products"] }),
      queryClient.invalidateQueries({ queryKey: ["admin", "inventory"] }),
      queryClient.invalidateQueries({ queryKey: ["admin", "overview"] }),
    ]);
  };

  const handleSaveProduct = async (values: ProductUpdateValues) => {
    setPageError(null);
    setSaveMessage(null);
    try {
      await updateProduct(productId, {
        name: values.name,
        slug: values.slug,
        shortDescription: values.shortDescription?.trim() || null,
        description: values.description?.trim() || null,
        status: values.status,
        fulfillmentType: values.fulfillmentType,
        isFeatured: values.isFeatured,
        categoryId: values.categoryId,
        brandId: values.brandId || null,
        metaTitle: values.metaTitle?.trim() || null,
        metaDescription: values.metaDescription?.trim() || null,
        metaKeywords: values.metaKeywords?.trim() || null,
        ogImage: values.ogImage?.trim() || null,
      });
      productForm.reset(values);
      await invalidateProduct();
      setSaveMessage("Product changes saved.");
    } catch (error) {
      setPageError(
        error instanceof ApiClientError
          ? error.message
          : "Failed to update product.",
      );
    }
  };

  const deleteProductMutation = useMutation({
    mutationFn: () => deleteProduct(productId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      router.replace("/admin/products");
    },
    onError: (error) => {
      setConfirmDeleteProduct(false);
      setPageError(
        error instanceof ApiClientError
          ? error.message
          : "Failed to delete product.",
      );
    },
  });

  const openAddVariantModal = () => {
    setEditingVariant(null);
    setVariantError(null);
    variantForm.reset({
      name: "",
      sku: "",
      price: "",
      compareAtPrice: "",
      costPrice: "",
      image: "",
      isDefault: false,
      isActive: true,
      quantity: 0,
    });
    setVariantModalOpen(true);
  };

  const openEditVariantModal = (variant: ProductVariantSummary) => {
    setEditingVariant(variant);
    setVariantError(null);
    variantForm.reset({
      name: variant.name,
      sku: variant.sku,
      price: variant.price,
      compareAtPrice: variant.compareAtPrice ?? "",
      costPrice: variant.costPrice ?? "",
      image: variant.image ?? "",
      isDefault: variant.isDefault,
      isActive: variant.isActive,
      quantity: variant.inventory?.quantity ?? 0,
    });
    setVariantModalOpen(true);
  };

  const handleVariantSubmit = async (values: VariantModalValues) => {
    setVariantError(null);
    try {
      if (editingVariant) {
        await updateProductVariant(productId, editingVariant.id, {
          name: values.name,
          sku: values.sku.trim().toUpperCase(),
          price: values.price,
          compareAtPrice: values.compareAtPrice?.trim() || null,
          costPrice: values.costPrice?.trim() || null,
          image: values.image?.trim() || null,
          isDefault: values.isDefault,
          isActive: values.isActive,
        });
      } else {
        await addProductVariant(productId, {
          name: values.name,
          sku: values.sku.trim().toUpperCase(),
          price: values.price,
          compareAtPrice: values.compareAtPrice?.trim() || undefined,
          costPrice: values.costPrice?.trim() || undefined,
          image: values.image?.trim() || undefined,
          isDefault: values.isDefault,
          isActive: values.isActive,
          inventory: {
            quantity: values.quantity,
            lowStockThreshold: 5,
            trackInventory: true,
            allowBackorder: false,
          },
        });
      }
      await invalidateProduct();
      setVariantModalOpen(false);
    } catch (error) {
      setVariantError(
        error instanceof ApiClientError
          ? error.message
          : "Failed to save variant.",
      );
    }
  };

  const handleDeleteVariant = async (variant: ProductVariantSummary) => {
    setPageError(null);
    setDeletingVariant(true);
    try {
      await deleteProductVariant(productId, variant.id);
      await invalidateProduct();
      setConfirmDeleteVariant(null);
    } catch (error) {
      setConfirmDeleteVariant(null);
      setPageError(
        error instanceof ApiClientError
          ? error.message
          : "Failed to delete variant.",
      );
    } finally {
      setDeletingVariant(false);
    }
  };

  const handleAttachMedia = async (media: {
    url: string;
    publicId?: string;
    mediaType: MediaKind;
  }) => {
    setPageError(null);
    await addProductImage(productId, {
      url: media.url,
      publicId: media.publicId,
      mediaType: media.mediaType,
    });
    await invalidateProduct();
  };

  if (productQuery.isLoading) {
    return <WorkspaceSkeleton />;
  }

  const product = productQuery.data;

  if (productQuery.isError || !product) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-surface p-8 text-center">
        <p className="text-base font-semibold text-foreground">
          Product not found
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          It may have been deleted or the ID is invalid.
        </p>
        <Link href="/admin/products">
          <Button className="mt-4" variant="outline">
            Back to Products
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link href="/admin/products">
            <Button type="button" variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                {product.name}
              </h1>
              <Badge
                variant={
                  product.status === "ACTIVE"
                    ? "success"
                    : product.status === "DRAFT"
                      ? "warning"
                      : "neutral"
                }
              >
                {product.status}
              </Badge>
              <Badge variant="default" className="font-mono">
                {product.salesCount ?? 0} sold
              </Badge>
            </div>
            <p className="font-mono text-xs text-muted-foreground">
              /{product.slug}
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="destructive"
          size="sm"
          disabled={deleteProductMutation.isPending}
          onClick={() => setConfirmDeleteProduct(true)}
        >
          <Trash2 className="h-3.5 w-3.5" />
          Delete Product
        </Button>
      </div>

      {saveMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{saveMessage}</span>
        </div>
      )}

      {pageError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{pageError}</span>
        </div>
      )}

      {/* Product Details Form */}
      <form
        onSubmit={productForm.handleSubmit(handleSaveProduct)}
        className="grid gap-6 lg:grid-cols-12"
      >
        <Card className="lg:col-span-8">
          <CardHeader>
            <CardTitle className="text-base">Product Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Product Name</Label>
                <Input {...productForm.register("name")} />
                {productForm.formState.errors.name && (
                  <p className="text-xs text-red-600">
                    {productForm.formState.errors.name.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label>Slug</Label>
                <Input
                  className="font-mono text-xs"
                  {...productForm.register("slug")}
                />
                {productForm.formState.errors.slug && (
                  <p className="text-xs text-red-600">
                    {productForm.formState.errors.slug.message}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Short Description</Label>
              <Input {...productForm.register("shortDescription")} />
            </div>

            <div className="space-y-1.5">
              <Label>Full Description</Label>
              <Controller
                name="description"
                control={productForm.control}
                render={({ field }) => (
                  <RichTextEditor
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    placeholder="Key specs, box contents, warranty notes..."
                  />
                )}
              />
            </div>

            <ProductSeoCard
              productName={editName}
              productSlug={editSlug}
              shortDescription={editShort}
              metaTitle={editMetaTitle}
              metaDescription={editMetaDesc}
              metaKeywords={editMetaKeywords}
              ogImage={editOgImage}
              onChange={(field, val) =>
                productForm.setValue(field, val, { shouldDirty: true })
              }
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-4 lg:sticky lg:top-22 lg:self-start">
          <CardHeader>
            <CardTitle className="text-base">Organization</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select {...productForm.register("status")}>
                <option value="DRAFT">Draft</option>
                <option value="ACTIVE">Active (Published)</option>
                <option value="ARCHIVED">Archived</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Inventory Model</Label>
              <Select {...productForm.register("fulfillmentType")}>
                <option value="IN_HOUSE">Ready Stock (OZYIN Warehouse)</option>
                <option value="SUPPLIER">Direct Dispatch / Pre-Order</option>
                <option value="HYBRID">Hybrid Stock</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select {...productForm.register("categoryId")}>
                {(categoriesQuery.data?.items ?? []).map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </Select>
              {productForm.formState.errors.categoryId && (
                <p className="text-xs text-red-600">
                  {productForm.formState.errors.categoryId.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Brand</Label>
              <Select {...productForm.register("brandId")}>
                <option value="">No brand</option>
                {(brandsQuery.data?.items ?? []).map((brand) => (
                  <option key={brand.id} value={brand.id}>
                    {brand.name}
                  </option>
                ))}
              </Select>
            </div>

            <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
              <input
                type="checkbox"
                {...productForm.register("isFeatured")}
                className="h-4 w-4 accent-brand"
              />
              Featured product
            </label>

            <Button
              type="submit"
              className="w-full"
              loading={productForm.formState.isSubmitting}
              loadingText="Saving..."
            >
              Save Product Details
            </Button>
          </CardContent>
        </Card>

        {productForm.formState.isDirty && (
          <div className="sticky bottom-4 z-20 lg:col-span-12">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-border bg-surface/95 px-4 py-3 shadow-[0_12px_32px_-8px_rgba(250,81,0,0.22)] backdrop-blur-md">
              <span className="text-xs font-medium text-foreground">
                You have unsaved product changes
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => productForm.reset()}
                >
                  Discard
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  loading={productForm.formState.isSubmitting}
                  loadingText="Saving..."
                >
                  Save Changes
                </Button>
              </div>
            </div>
          </div>
        )}
      </form>

      {/* Variants Manager */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base">Product Variants</CardTitle>
            <CardDescription>
              Manage SKUs, selling prices, regular prices, and cost prices.
            </CardDescription>
          </div>
          <Button size="sm" onClick={openAddVariantModal}>
            <Plus className="h-3.5 w-3.5" />
            Add Variant
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Variant</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead>Selling Price</TableHead>
                <TableHead>Regular Price</TableHead>
                <TableHead>Cost Price</TableHead>
                <TableHead>Available</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {product.variants.map((variant) => (
                <TableRow key={variant.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-foreground">
                        {variant.name}
                      </span>
                      {variant.isDefault && (
                        <Badge variant="default">Default</Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    <div className="inline-flex items-center gap-1">
                      <span>{variant.sku}</span>
                      <CopyButton value={variant.sku} iconOnly />
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-sm font-medium tabular-nums">
                    {formatBdt(variant.price)}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground tabular-nums">
                    {variant.compareAtPrice
                      ? formatBdt(variant.compareAtPrice)
                      : "—"}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground tabular-nums">
                    {variant.costPrice ? formatBdt(variant.costPrice) : "—"}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {variant.inventory?.availableQuantity ?? 0}
                  </TableCell>
                  <TableCell>
                    <Badge variant={variant.isActive ? "success" : "neutral"}>
                      {variant.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => openEditVariantModal(variant)}
                        aria-label={`Edit ${variant.name}`}
                      >
                        <Edit3 className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setConfirmDeleteVariant(variant)}
                        aria-label={`Delete ${variant.name}`}
                      >
                        <Trash2 className="h-4 w-4 text-red-600" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Gallery Photos & Videos Manager */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Product Media (Photos &amp; Videos)
          </CardTitle>
          <CardDescription>
            Drag &amp; drop photos or product showcase videos (MP4, WebM, MOV) — files attach automatically.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ProductMediaDropzone
            folder="products"
            onAddMedia={handleAttachMedia}
          />

          {product.images.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {product.images.map((img) => {
                const isVideo =
                  img.mediaType === "VIDEO" || isVideoUrl(img.url);
                return (
                  <div
                    key={img.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border p-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {isVideo ? (
                        <video
                          src={img.url}
                          controls
                          muted
                          className="h-14 w-20 shrink-0 rounded-lg border border-border bg-black object-cover"
                        />
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={img.url}
                          alt={img.altText ?? product.name}
                          className="h-14 w-14 shrink-0 rounded-lg border border-border bg-white object-cover"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate font-mono text-xs text-zinc-600">
                            Order #{img.sortOrder}
                          </p>
                          <Badge variant={isVideo ? "default" : "neutral"}>
                            {isVideo ? "VIDEO" : "IMAGE"}
                          </Badge>
                        </div>
                        {img.isPrimary && (
                          <Badge variant="success" className="mt-1">
                            Primary
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      {!isVideo && !img.isPrimary && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          title="Set as primary"
                          onClick={async () => {
                            setPageError(null);
                            try {
                              await updateProductImage(productId, img.id, {
                                isPrimary: true,
                              });
                              await invalidateProduct();
                            } catch (err) {
                              setPageError(
                                err instanceof ApiClientError
                                  ? err.message
                                  : "Failed to set primary image.",
                              );
                            }
                          }}
                        >
                          <Star className="h-4 w-4 text-zinc-400" />
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={async () => {
                          setPageError(null);
                          try {
                            await deleteProductImage(productId, img.id);
                            await invalidateProduct();
                          } catch (err) {
                            setPageError(
                              err instanceof ApiClientError
                                ? err.message
                                : "Failed to delete media.",
                            );
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4 text-red-600" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={variantModalOpen}
        onClose={() => setVariantModalOpen(false)}
        title={editingVariant ? "Edit Variant" : "Add Variant"}
      >
        <form
          onSubmit={variantForm.handleSubmit(handleVariantSubmit)}
          className="space-y-4"
        >
          {variantError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {variantError}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Variant Name</Label>
              <Input {...variantForm.register("name")} />
              {variantForm.formState.errors.name && (
                <p className="text-xs text-red-600">
                  {variantForm.formState.errors.name.message}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>SKU</Label>
              <Input
                className="font-mono text-xs uppercase"
                {...variantForm.register("sku")}
              />
              {variantForm.formState.errors.sku && (
                <p className="text-xs text-red-600">
                  {variantForm.formState.errors.sku.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Selling Price (৳)</Label>
              <Input
                className="font-mono text-xs"
                {...variantForm.register("price")}
              />
              {variantForm.formState.errors.price && (
                <p className="text-xs text-red-600">
                  {variantForm.formState.errors.price.message}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Regular Price (৳)</Label>
              <Input
                className="font-mono text-xs"
                {...variantForm.register("compareAtPrice")}
              />
              {variantForm.formState.errors.compareAtPrice && (
                <p className="text-xs text-red-600">
                  {variantForm.formState.errors.compareAtPrice.message}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Cost Price (৳)</Label>
              <Input
                className="font-mono text-xs"
                {...variantForm.register("costPrice")}
              />
              {variantForm.formState.errors.costPrice && (
                <p className="text-xs text-red-600">
                  {variantForm.formState.errors.costPrice.message}
                </p>
              )}
            </div>
          </div>

          {!editingVariant && (
            <div className="space-y-1.5">
              <Label>Initial Stock Quantity</Label>
              <Input
                type="number"
                min={0}
                className="font-mono text-xs"
                {...variantForm.register("quantity", {
                  setValueAs: (v) => (v === "" ? 0 : Number(v)),
                })}
              />
              {variantForm.formState.errors.quantity && (
                <p className="text-xs text-red-600">
                  {variantForm.formState.errors.quantity.message}
                </p>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Variant Swatch / Photo (optional)</Label>
            <ImageUploadField
              folder="variants"
              value={variantImageValue}
              onChange={(next) =>
                variantForm.setValue("image", next.url, { shouldDirty: true })
              }
            />
          </div>

          <div className="flex gap-5 text-sm font-medium">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                {...variantForm.register("isDefault")}
                className="h-4 w-4 accent-brand"
              />
              Default variant
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                {...variantForm.register("isActive")}
                className="h-4 w-4 accent-brand"
              />
              Active
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setVariantModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={variantForm.formState.isSubmitting}
            >
              {variantForm.formState.isSubmitting
                ? "Saving..."
                : editingVariant
                  ? "Save Variant"
                  : "Add Variant"}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={confirmDeleteProduct}
        onClose={() => {
          if (!deleteProductMutation.isPending) setConfirmDeleteProduct(false);
        }}
        onConfirm={() => deleteProductMutation.mutate()}
        loading={deleteProductMutation.isPending}
        title="Delete Product Permanently"
        description={`Permanently delete "${product.name}" and all of its variants and inventory records? This cannot be undone.`}
        confirmLabel="Delete Product"
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteVariant)}
        onClose={() => {
          if (!deletingVariant) setConfirmDeleteVariant(null);
        }}
        onConfirm={() => {
          if (confirmDeleteVariant) {
            void handleDeleteVariant(confirmDeleteVariant);
          }
        }}
        loading={deletingVariant}
        title="Delete Variant"
        description={
          confirmDeleteVariant
            ? `Permanently delete variant "${confirmDeleteVariant.name}" (${confirmDeleteVariant.sku})?`
            : ""
        }
        confirmLabel="Delete Variant"
      />
    </div>
  );
}
