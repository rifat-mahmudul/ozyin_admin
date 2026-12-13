import { API_BASE_URL, apiRequest } from "@/lib/api-client";
import type {
  BrandSummary,
  CategorySummary,
  FulfillmentType,
  HealthReadyResponse,
  PaginationMeta,
  ProductImageSummary,
  ProductStatus,
  ProductSummary,
  ProductVariantSummary,
  UploadedImage,
} from "@/types/api";

export interface CatalogListResult<T> {
  items: T[];
  meta: PaginationMeta;
}

export type MediaUploadFolder =
  | "products"
  | "categories"
  | "brands"
  | "offers"
  | "banners"
  | "seo"
  | "variants";

export async function uploadMediaImage(
  file: File,
  folder: MediaUploadFolder,
  kind: "auto" | "image" | "video" = "auto",
): Promise<UploadedImage> {
  const formData = new FormData();
  formData.append("file", file);

  const res = await apiRequest<{ image?: UploadedImage; media?: UploadedImage }>(
    `/media/upload?folder=${folder}&kind=${kind}`,
    {
      method: "POST",
      body: formData,
    },
  );

  const uploaded = res.data?.media ?? res.data?.image;
  if (!uploaded) {
    throw new Error("Invalid media upload response.");
  }

  return uploaded;
}

export async function fetchCategories(params?: {
  page?: number;
  limit?: number;
  search?: string;
  includeInactive?: boolean;
}): Promise<CatalogListResult<CategorySummary>> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.search) qs.set("search", params.search);
  if (params?.includeInactive) qs.set("includeInactive", "true");

  const query = qs.toString();
  const res = await apiRequest<{ categories: CategorySummary[] }>(
    `/categories${query ? `?${query}` : ""}`,
  );

  return {
    items: res.data?.categories ?? [],
    meta: res.meta ?? { page: 1, limit: 20, total: 0, totalPages: 0 },
  };
}

export interface CategoryMutationPayload {
  name: string;
  slug?: string;
  description?: string | null;
  image?: string | null;
  imagePublicId?: string | null;
  parentId?: string | null;
  sortOrder?: number;
  isActive?: boolean;
  metaTitle?: string | null;
  metaDescription?: string | null;
}

export async function createCategory(
  payload: CategoryMutationPayload,
): Promise<CategorySummary> {
  const res = await apiRequest<{ category: CategorySummary }>("/categories", {
    method: "POST",
    body: payload,
  });
  return res.data!.category;
}

export async function updateCategory(
  id: string,
  payload: Partial<CategoryMutationPayload>,
): Promise<CategorySummary> {
  const res = await apiRequest<{ category: CategorySummary }>(
    `/categories/${id}`,
    {
      method: "PATCH",
      body: payload,
    },
  );
  return res.data!.category;
}

export async function deleteCategory(id: string): Promise<void> {
  await apiRequest(`/categories/${id}`, { method: "DELETE" });
}

export async function fetchBrands(params?: {
  page?: number;
  limit?: number;
  search?: string;
  includeInactive?: boolean;
}): Promise<CatalogListResult<BrandSummary>> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.search) qs.set("search", params.search);
  if (params?.includeInactive) qs.set("includeInactive", "true");

  const query = qs.toString();
  const res = await apiRequest<{ brands: BrandSummary[] }>(
    `/brands${query ? `?${query}` : ""}`,
  );

  return {
    items: res.data?.brands ?? [],
    meta: res.meta ?? { page: 1, limit: 20, total: 0, totalPages: 0 },
  };
}

export interface BrandMutationPayload {
  name: string;
  slug?: string;
  description?: string | null;
  logo?: string | null;
  logoPublicId?: string | null;
  isActive?: boolean;
}

export async function createBrand(
  payload: BrandMutationPayload,
): Promise<BrandSummary> {
  const res = await apiRequest<{ brand: BrandSummary }>("/brands", {
    method: "POST",
    body: payload,
  });
  return res.data!.brand;
}

export async function updateBrand(
  id: string,
  payload: Partial<BrandMutationPayload>,
): Promise<BrandSummary> {
  const res = await apiRequest<{ brand: BrandSummary }>(`/brands/${id}`, {
    method: "PATCH",
    body: payload,
  });
  return res.data!.brand;
}

export async function deleteBrand(id: string): Promise<void> {
  await apiRequest(`/brands/${id}`, { method: "DELETE" });
}

export async function fetchProducts(params?: {
  page?: number;
  limit?: number;
  search?: string;
  status?: ProductStatus;
  category?: string;
  brand?: string;
  sortBy?: string;
}): Promise<CatalogListResult<ProductSummary>> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.search) qs.set("search", params.search);
  if (params?.status) qs.set("status", params.status);
  if (params?.category) qs.set("category", params.category);
  if (params?.brand) qs.set("brand", params.brand);
  if (params?.sortBy) qs.set("sortBy", params.sortBy);

  const query = qs.toString();
  const res = await apiRequest<{ products: ProductSummary[] }>(
    `/products${query ? `?${query}` : ""}`,
  );

  return {
    items: res.data?.products ?? [],
    meta: res.meta ?? { page: 1, limit: 20, total: 0, totalPages: 0 },
  };
}

export async function fetchProductByIdentifier(
  identifier: string,
): Promise<ProductSummary> {
  const res = await apiRequest<{ product: ProductSummary }>(
    `/products/${identifier}`,
  );
  if (!res.data?.product) {
    throw new Error("Product not found.");
  }
  return res.data.product;
}

export interface VariantMutationPayload {
  name: string;
  sku: string;
  barcode?: string;
  price: string;
  compareAtPrice?: string;
  costPrice?: string;
  image?: string;
  isDefault?: boolean;
  isActive?: boolean;
  inventory?: {
    quantity: number;
    lowStockThreshold: number;
    trackInventory: boolean;
    allowBackorder: boolean;
  };
}

export interface ProductCreatePayload {
  name: string;
  slug?: string;
  shortDescription?: string;
  description?: string;
  status: ProductStatus;
  fulfillmentType: FulfillmentType;
  isFeatured: boolean;
  metaTitle?: string | null;
  metaDescription?: string | null;
  metaKeywords?: string | null;
  ogImage?: string | null;
  categoryId: string;
  brandId?: string | null;
  variants: VariantMutationPayload[];
  images?: Array<{
    url: string;
    publicId?: string;
    mediaType?: "IMAGE" | "VIDEO";
    thumbnailUrl?: string;
    altText?: string;
    sortOrder?: number;
    isPrimary?: boolean;
  }>;
}

export async function createProduct(
  payload: ProductCreatePayload,
): Promise<ProductSummary> {
  const res = await apiRequest<{ product: ProductSummary }>("/products", {
    method: "POST",
    body: payload,
  });
  return res.data!.product;
}

export async function updateProduct(
  id: string,
  payload: Partial<{
    name: string;
    slug: string;
    shortDescription: string | null;
    description: string | null;
    status: ProductStatus;
    fulfillmentType: FulfillmentType;
    isFeatured: boolean;
    metaTitle: string | null;
    metaDescription: string | null;
    metaKeywords: string | null;
    ogImage: string | null;
    categoryId: string;
    brandId: string | null;
  }>,
): Promise<ProductSummary> {
  const res = await apiRequest<{ product: ProductSummary }>(`/products/${id}`, {
    method: "PATCH",
    body: payload,
  });
  return res.data!.product;
}

export async function deleteProduct(id: string): Promise<void> {
  await apiRequest(`/products/${id}`, { method: "DELETE" });
}

export async function bulkUpdateProductStatus(payload: {
  productIds: string[];
  status: ProductStatus;
}): Promise<{
  updatedCount: number;
  updatedIds: string[];
  failed: Array<{ id: string; reason: string }>;
}> {
  const res = await apiRequest<{
    updatedCount: number;
    updatedIds: string[];
    failed: Array<{ id: string; reason: string }>;
  }>("/products/bulk-status", {
    method: "PATCH",
    body: payload,
  });
  return (
    res.data ?? {
      updatedCount: 0,
      updatedIds: [],
      failed: [],
    }
  );
}

export async function addProductVariant(
  productId: string,
  payload: VariantMutationPayload,
): Promise<ProductVariantSummary> {
  const res = await apiRequest<{ variant: ProductVariantSummary }>(
    `/products/${productId}/variants`,
    {
      method: "POST",
      body: payload,
    },
  );
  return res.data!.variant;
}

export async function updateProductVariant(
  productId: string,
  variantId: string,
  payload: Partial<
    Omit<
      VariantMutationPayload,
      "inventory" | "compareAtPrice" | "costPrice" | "image"
    > & {
      compareAtPrice: string | null;
      costPrice: string | null;
      image: string | null;
    }
  >,
): Promise<ProductVariantSummary> {
  const res = await apiRequest<{ variant: ProductVariantSummary }>(
    `/products/${productId}/variants/${variantId}`,
    {
      method: "PATCH",
      body: payload,
    },
  );
  return res.data!.variant;
}

export async function deleteProductVariant(
  productId: string,
  variantId: string,
): Promise<void> {
  await apiRequest(`/products/${productId}/variants/${variantId}`, {
    method: "DELETE",
  });
}

export async function addProductImage(
  productId: string,
  payload: {
    url: string;
    publicId?: string;
    mediaType?: "IMAGE" | "VIDEO";
    thumbnailUrl?: string;
    altText?: string;
    sortOrder?: number;
    isPrimary?: boolean;
  },
): Promise<ProductImageSummary> {
  const res = await apiRequest<{ image: ProductImageSummary }>(
    `/products/${productId}/images`,
    {
      method: "POST",
      body: payload,
    },
  );
  return res.data!.image;
}

export async function updateProductImage(
  productId: string,
  imageId: string,
  payload: {
    altText?: string | null;
    sortOrder?: number;
    isPrimary?: boolean;
  },
): Promise<ProductImageSummary> {
  const res = await apiRequest<{ image: ProductImageSummary }>(
    `/products/${productId}/images/${imageId}`,
    {
      method: "PATCH",
      body: payload,
    },
  );
  return res.data!.image;
}

export async function deleteProductImage(
  productId: string,
  imageId: string,
): Promise<void> {
  await apiRequest(`/products/${productId}/images/${imageId}`, {
    method: "DELETE",
  });
}

export async function fetchHealthReady(): Promise<HealthReadyResponse> {
  const res = await fetch(`${API_BASE_URL}/health/ready`, {
    cache: "no-store",
  });
  return (await res.json()) as HealthReadyResponse;
}
