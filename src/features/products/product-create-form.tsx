"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  Plus,
  Star,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import {
  ImageUploadField,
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { ApiClientError } from "@/lib/api-client";
import { slugifyText } from "@/lib/utils";
import {
  createProduct,
  fetchBrands,
  fetchCategories,
} from "@/services/catalog.service";
import type { MediaKind } from "@/types/api";
import { ProductSeoCard } from "./product-seo-card";

const priceStringSchema = z
  .string()
  .trim()
  .regex(/^\d{1,10}(?:\.\d{1,2})?$/, "Enter valid BDT amount (e.g. 1900.00)");

const createProductFormSchema = z.object({
  name: z.string().trim().min(2, "Product name is required").max(180),
  slug: z.string().trim().max(160).optional(),
  shortDescription: z.string().trim().max(500).optional(),
  description: z.string().trim().max(15000).optional(),
  status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]),
  fulfillmentType: z.enum(["SUPPLIER", "IN_HOUSE", "HYBRID"]),
  isFeatured: z.boolean(),
  categoryId: z.string().min(1, "Select a category"),
  brandId: z.string().optional(),
  metaTitle: z.string().trim().max(160).optional(),
  metaDescription: z.string().trim().max(320).optional(),
  metaKeywords: z.string().trim().max(300).optional(),
  ogImage: z.string().trim().optional(),
  variants: z
    .array(
      z.object({
        name: z.string().trim().min(1, "Variant name is required").max(120),
        sku: z.string().trim().min(2, "SKU is required").max(64),
        price: priceStringSchema,
        compareAtPrice: z.string().trim().optional(),
        costPrice: z.string().trim().optional(),
        image: z.string().trim().optional(),
        quantity: z.number().int().min(0),
        trackInventory: z.boolean(),
        allowBackorder: z.boolean(),
        isDefault: z.boolean(),
        isActive: z.boolean(),
      }),
    )
    .min(1, "At least one variant is required"),
});

type CreateProductFormValues = z.infer<typeof createProductFormSchema>;

interface DraftGalleryImage {
  url: string;
  publicId?: string;
  mediaType: MediaKind;
  altText?: string;
  isPrimary: boolean;
}

export function ProductCreateForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);
  const [customSlugMode, setCustomSlugMode] = useState(false);
  const [images, setImages] = useState<DraftGalleryImage[]>([]);

  const categoriesQuery = useQuery({
    queryKey: ["admin", "categories", "select"],
    queryFn: () => fetchCategories({ limit: 100, includeInactive: true }),
  });

  const brandsQuery = useQuery({
    queryKey: ["admin", "brands", "select"],
    queryFn: () => fetchBrands({ limit: 100, includeInactive: true }),
  });

  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CreateProductFormValues>({
    resolver: zodResolver(createProductFormSchema),
    defaultValues: {
      name: "",
      slug: "",
      shortDescription: "",
      description: "",
      status: "DRAFT",
      fulfillmentType: "SUPPLIER",
      isFeatured: false,
      categoryId: "",
      brandId: "",
      metaTitle: "",
      metaDescription: "",
      metaKeywords: "",
      ogImage: "",
      variants: [
        {
          name: "Default",
          sku: "",
          price: "",
          compareAtPrice: "",
          costPrice: "",
          image: "",
          quantity: 0,
          trackInventory: true,
          allowBackorder: false,
          isDefault: true,
          isActive: true,
        },
      ],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "variants",
  });

  const watchedVariants = useWatch({
    control,
    name: "variants",
  });
  const watchedName = useWatch({ control, name: "name" }) ?? "";
  const watchedSlug = useWatch({ control, name: "slug" }) ?? "";
  const watchedShort = useWatch({ control, name: "shortDescription" }) ?? "";
  const watchedMetaTitle = useWatch({ control, name: "metaTitle" }) ?? "";
  const watchedMetaDesc = useWatch({ control, name: "metaDescription" }) ?? "";
  const watchedMetaKeywords = useWatch({ control, name: "metaKeywords" }) ?? "";
  const watchedOgImage = useWatch({ control, name: "ogImage" }) ?? "";

  const autoPreviewSlug = slugifyText(watchedName);

  const setDefaultVariant = (targetIndex: number) => {
    (watchedVariants ?? []).forEach((_, idx) => {
      setValue(`variants.${idx}.isDefault`, idx === targetIndex);
    });
  };

  const handleAddGalleryMedia = (media: {
    url: string;
    publicId?: string;
    mediaType: MediaKind;
  }) => {
    setImages((prev) => {
      const hasPrimaryImage = prev.some(
        (item) => item.isPrimary && item.mediaType !== "VIDEO",
      );
      return [
        ...prev,
        {
          url: media.url,
          publicId: media.publicId,
          mediaType: media.mediaType,
          isPrimary: media.mediaType !== "VIDEO" && !hasPrimaryImage,
        },
      ];
    });
  };

  const onSubmit = async (values: CreateProductFormValues) => {
    setServerError(null);
    try {
      const created = await createProduct({
        name: values.name,
        slug: customSlugMode ? values.slug?.trim() || undefined : undefined,
        shortDescription: values.shortDescription?.trim() || undefined,
        description: values.description?.trim() || undefined,
        status: values.status,
        fulfillmentType: values.fulfillmentType,
        isFeatured: values.isFeatured,
        metaTitle: values.metaTitle?.trim() || undefined,
        metaDescription: values.metaDescription?.trim() || undefined,
        metaKeywords: values.metaKeywords?.trim() || undefined,
        ogImage: values.ogImage?.trim() || undefined,
        categoryId: values.categoryId,
        brandId: values.brandId || null,
        variants: values.variants.map((v) => ({
          name: v.name,
          sku: v.sku.trim().toUpperCase(),
          price: v.price,
          compareAtPrice: v.compareAtPrice?.trim() || undefined,
          costPrice: v.costPrice?.trim() || undefined,
          image: v.image?.trim() || undefined,
          isDefault: v.isDefault,
          isActive: v.isActive,
          inventory: {
            quantity: v.quantity,
            lowStockThreshold: 5,
            trackInventory: v.trackInventory,
            allowBackorder: v.allowBackorder,
          },
        })),
        images: images.map((img, idx) => ({
          url: img.url,
          publicId: img.publicId,
          mediaType: img.mediaType,
          altText: img.altText,
          sortOrder: idx,
          isPrimary: img.isPrimary,
        })),
      });

      await queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      router.replace(`/admin/products/${created.id}`);
    } catch (error) {
      setServerError(
        error instanceof ApiClientError
          ? error.message
          : "Failed to create product.",
      );
    }
  };

  return (
    <div className="w-full space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/admin/products">
          <Button type="button" variant="outline" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Create New Product
          </h1>
          <p className="text-sm text-muted-foreground">
            Add product details, BDT pricing, variants, and gallery images.
          </p>
        </div>
      </div>

      {serverError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{serverError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-6 lg:grid-cols-12">
        {/* Main Column */}
        <div className="space-y-6 lg:col-span-8">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">General Information</CardTitle>
              <CardDescription>
                Title, URL slug, and customer-facing summary.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="prod-name">Product Name</Label>
                <Input
                  id="prod-name"
                  placeholder="e.g. CYXG Q102 3-in-1 Wireless Earbuds"
                  {...register("name")}
                />
                {errors.name && (
                  <p className="text-xs text-red-600">{errors.name.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="prod-slug">URL Slug (Auto-Generated)</Label>
                  <button
                    type="button"
                    onClick={() => {
                      if (!customSlugMode && !watchedSlug && autoPreviewSlug) {
                        setValue("slug", autoPreviewSlug);
                      }
                      setCustomSlugMode((prev) => !prev);
                    }}
                    className="text-xs font-medium text-brand hover:underline cursor-pointer"
                  >
                    {customSlugMode ? "Use automatic slug" : "Customize slug"}
                  </button>
                </div>
                {customSlugMode ? (
                  <>
                    <Input
                      id="prod-slug"
                      placeholder="cyxg-q102-3-in-1-wireless-earbuds"
                      className="font-mono text-xs"
                      {...register("slug")}
                    />
                    {errors.slug && (
                      <p className="text-xs text-red-600">
                        {errors.slug.message}
                      </p>
                    )}
                  </>
                ) : (
                  <div className="flex h-10 items-center rounded-xl border border-dashed border-border bg-surface-muted/60 px-3 font-mono text-xs text-muted-foreground">
                    /products/{autoPreviewSlug || "auto-generated-from-name"}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prod-short">Short Description</Label>
                <Input
                  id="prod-short"
                  placeholder="Compact highlight for product cards..."
                  {...register("shortDescription")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prod-desc">Full Description</Label>
                <Controller
                  name="description"
                  control={control}
                  render={({ field }) => (
                    <RichTextEditor
                      id="prod-desc"
                      value={field.value ?? ""}
                      onChange={field.onChange}
                      placeholder="Key specs, box contents, warranty notes..."
                    />
                  )}
                />
              </div>
            </CardContent>
          </Card>

          <ProductSeoCard
            productName={watchedName}
            productSlug={customSlugMode ? watchedSlug : autoPreviewSlug}
            shortDescription={watchedShort}
            metaTitle={watchedMetaTitle}
            metaDescription={watchedMetaDesc}
            metaKeywords={watchedMetaKeywords}
            ogImage={watchedOgImage}
            onChange={(field, val) => setValue(field, val)}
          />

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">Variants &amp; BDT Pricing</CardTitle>
                <CardDescription>
                  Each purchasable color, switch, or model needs its own SKU and
                  price.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  append({
                    name: "",
                    sku: "",
                    price: "",
                    compareAtPrice: "",
                    costPrice: "",
                    image: "",
                    quantity: 0,
                    trackInventory: true,
                    allowBackorder: false,
                    isDefault: false,
                    isActive: true,
                  })
                }
              >
                <Plus className="h-3.5 w-3.5" />
                Add Variant
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {fields.map((field, index) => (
                <div
                  key={field.id}
                  className="space-y-4 rounded-xl border border-border bg-surface-muted/30 p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                      Variant #{index + 1}
                    </span>
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-1.5 text-xs font-medium cursor-pointer">
                        <input
                          type="radio"
                          name="default-variant"
                          checked={watchedVariants?.[index]?.isDefault ?? false}
                          onChange={() => setDefaultVariant(index)}
                          className="accent-brand"
                        />
                        Default
                      </label>
                      {fields.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => remove(index)}
                          aria-label="Remove variant"
                        >
                          <Trash2 className="h-4 w-4 text-red-600" />
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Variant Name</Label>
                      <Input
                        placeholder="e.g. Matte Black / Red Switch"
                        {...register(`variants.${index}.name`)}
                      />
                      {errors.variants?.[index]?.name && (
                        <p className="text-xs text-red-600">
                          {errors.variants[index]?.name?.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <Label>SKU</Label>
                      <Input
                        placeholder="e.g. CYXG-Q102-BLK"
                        className="font-mono text-xs uppercase"
                        {...register(`variants.${index}.sku`)}
                      />
                      {errors.variants?.[index]?.sku && (
                        <p className="text-xs text-red-600">
                          {errors.variants[index]?.sku?.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-4">
                    <div className="space-y-1.5">
                      <Label>Selling Price (৳)</Label>
                      <Input
                        placeholder="1900.00"
                        className="font-mono text-xs"
                        {...register(`variants.${index}.price`)}
                      />
                      {errors.variants?.[index]?.price && (
                        <p className="text-xs text-red-600">
                          {errors.variants[index]?.price?.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <Label>Regular Price (৳)</Label>
                      <Input
                        placeholder="1950.00"
                        className="font-mono text-xs"
                        {...register(`variants.${index}.compareAtPrice`)}
                      />
                      {errors.variants?.[index]?.compareAtPrice && (
                        <p className="text-xs text-red-600">
                          {errors.variants[index]?.compareAtPrice?.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <Label>Cost Price (৳)</Label>
                      <Input
                        placeholder="1200.00"
                        className="font-mono text-xs"
                        {...register(`variants.${index}.costPrice`)}
                      />
                      {errors.variants?.[index]?.costPrice && (
                        <p className="text-xs text-red-600">
                          {errors.variants[index]?.costPrice?.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <Label>Initial Stock</Label>
                      <Input
                        type="number"
                        min={0}
                        className="font-mono text-xs"
                        {...register(`variants.${index}.quantity`, {
                          setValueAs: (v) => (v === "" ? 0 : Number(v)),
                        })}
                      />
                      {errors.variants?.[index]?.quantity && (
                        <p className="text-xs text-red-600">
                          {errors.variants[index]?.quantity?.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5 border-t border-border/60 pt-3">
                    <Label>Variant Swatch / Photo (optional)</Label>
                    <ImageUploadField
                      folder="variants"
                      value={watchedVariants?.[index]?.image ?? ""}
                      onChange={(next) =>
                        setValue(`variants.${index}.image`, next.url, {
                          shouldDirty: true,
                        })
                      }
                    />
                  </div>

                  <div className="flex flex-wrap gap-5 pt-1 text-xs font-medium text-zinc-700">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        {...register(`variants.${index}.trackInventory`)}
                        className="h-4 w-4 accent-brand"
                      />
                      Track inventory
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        {...register(`variants.${index}.allowBackorder`)}
                        className="h-4 w-4 accent-brand"
                      />
                      Allow backorder / supplier order
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        {...register(`variants.${index}.isActive`)}
                        className="h-4 w-4 accent-brand"
                      />
                      Variant active
                    </label>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Product Media (Photos &amp; Videos)
              </CardTitle>
              <CardDescription>
                Drag &amp; drop multiple product photos or demo videos (MP4, WebM, MOV), or attach direct URLs.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <ProductMediaDropzone
                folder="products"
                onAddMedia={handleAddGalleryMedia}
              />

              {images.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {images.map((img, idx) => (
                    <div
                      key={`${img.url}-${idx}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border p-2.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {img.mediaType === "VIDEO" ? (
                          <video
                            src={img.url}
                            controls
                            muted
                            className="h-12 w-16 shrink-0 rounded-lg border border-border bg-black object-cover"
                          />
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={img.url}
                            alt={`Gallery ${idx + 1}`}
                            className="h-12 w-12 shrink-0 rounded-lg border border-border bg-white object-cover"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate font-mono text-xs text-zinc-600">
                              #{idx + 1}
                            </p>
                            <Badge
                              variant={
                                img.mediaType === "VIDEO"
                                  ? "default"
                                  : "neutral"
                              }
                            >
                              {img.mediaType}
                            </Badge>
                          </div>
                          {img.isPrimary && (
                            <span className="text-[11px] font-semibold text-brand">
                              Primary image
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        {img.mediaType !== "VIDEO" && !img.isPrimary && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            title="Set as primary"
                            onClick={() =>
                              setImages((prev) =>
                                prev.map((item, i) => ({
                                  ...item,
                                  isPrimary: i === idx,
                                })),
                              )
                            }
                          >
                            <Star className="h-4 w-4 text-zinc-400" />
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() =>
                            setImages((prev) => {
                              const next = prev.filter((_, i) => i !== idx);
                              if (
                                !next.some((item) => item.isPrimary)
                              ) {
                                const firstImgIdx = next.findIndex(
                                  (item) => item.mediaType !== "VIDEO",
                                );
                                if (firstImgIdx !== -1) {
                                  next[firstImgIdx] = {
                                    ...next[firstImgIdx],
                                    isPrimary: true,
                                  };
                                }
                              }
                              return next;
                            })
                          }
                        >
                          <Trash2 className="h-4 w-4 text-red-600" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar Column */}
        <div className="space-y-6 lg:col-span-4 lg:sticky lg:top-22 lg:self-start">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Publishing &amp; Organization</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="prod-status">Publication Status</Label>
                <Select id="prod-status" {...register("status")}>
                  <option value="DRAFT">Draft</option>
                  <option value="ACTIVE">Active (Published)</option>
                  <option value="ARCHIVED">Archived</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prod-fulfillment">Inventory Sourcing</Label>
                <Select id="prod-fulfillment" {...register("fulfillmentType")}>
                  <option value="IN_HOUSE">Ready Stock (OZYIN Warehouse)</option>
                  <option value="SUPPLIER">Direct Dispatch / Pre-Order</option>
                  <option value="HYBRID">Hybrid Stock</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prod-cat">Category</Label>
                <Select id="prod-cat" {...register("categoryId")}>
                  <option value="">
                    {categoriesQuery.isLoading
                      ? "Loading categories..."
                      : "Select category..."}
                  </option>
                  {(categoriesQuery.data?.items ?? []).map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </Select>
                {errors.categoryId && (
                  <p className="text-xs text-red-600">
                    {errors.categoryId.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prod-brand">Brand (optional)</Label>
                <Select id="prod-brand" {...register("brandId")}>
                  <option value="">
                    {brandsQuery.isLoading ? "Loading brands..." : "No brand"}
                  </option>
                  {(brandsQuery.data?.items ?? []).map((brand) => (
                    <option key={brand.id} value={brand.id}>
                      {brand.name}
                    </option>
                  ))}
                </Select>
              </div>

              <label className="flex items-center gap-2 pt-2 text-sm font-medium text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  {...register("isFeatured")}
                  className="h-4 w-4 accent-brand"
                />
                Feature on storefront
              </label>

              <div className="border-t border-border pt-4">
                <Button
                  type="submit"
                  className="w-full"
                  loading={isSubmitting}
                  loadingText="Creating Product..."
                >
                  Create Product
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sticky mobile / quick-submit bar */}
        <div className="sticky bottom-4 z-20 lg:col-span-12">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface/95 px-4 py-3 shadow-[0_12px_32px_-8px_rgba(12,14,20,0.16)] backdrop-blur-md">
            <p className="text-xs text-muted-foreground">
              {fields.length} variant{fields.length === 1 ? "" : "s"} ·{" "}
              {images.length} gallery media item{images.length === 1 ? "" : "s"}
            </p>
            <div className="flex items-center gap-2">
              <Link href="/admin/products">
                <Button type="button" variant="outline" size="sm">
                  Cancel
                </Button>
              </Link>
              <Button
                type="submit"
                size="sm"
                loading={isSubmitting}
                loadingText="Creating..."
              >
                Create Product
              </Button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
