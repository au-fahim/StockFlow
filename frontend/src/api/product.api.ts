import { api, apiPage } from '@/libs/api';
import type { CatalogProductInput, ProductDetailsInput, VariantInput } from '@/schemas/product.schema';
import type { BranchProductAvailability, Product, ProductListFilters, ProductStatus, ProductVariant } from '@/types/product.type';
import { toQuery } from '@/utils/query';

const one = (businessId: string, productId: string) => `/products/${businessId}/${productId}`;

export const getBusinessProducts = (businessId: string, filters: ProductListFilters) => apiPage<Product[]>(`/products/${businessId}?${toQuery(filters)}`);

export const getProduct = (businessId: string, productId: string) => api<Product>(one(businessId, productId));

export const createProduct = (businessId: string, { imageUrl, variantName, basePrice, barcode, ...details }: CatalogProductInput) =>
  api<Product>(`/products/${businessId}`, 'POST', {
    ...details,
    status: 'DRAFT',
    images: imageUrl ? [{ url: imageUrl, sortOrder: 0 }] : [],
    variants: [{ variantName, basePrice, barcode }],
  });

export const updateProduct = (businessId: string, productId: string, values: Partial<ProductDetailsInput>) =>
  api<Product>(one(businessId, productId), 'PATCH', values);

export const setProductStatus = (businessId: string, productId: string, status: Exclude<ProductStatus, 'ARCHIVED'>) =>
  api<Product>(one(businessId, productId), 'PATCH', { status });

export const archiveProduct = (businessId: string, productId: string) => api(one(businessId, productId), 'DELETE');

export const createVariant = (businessId: string, productId: string, values: VariantInput) =>
  api<ProductVariant>(`${one(businessId, productId)}/variants`, 'POST', values);

export const updateVariant = (businessId: string, productId: string, variantId: string, values: Partial<VariantInput>) =>
  api<ProductVariant>(`${one(businessId, productId)}/variants/${variantId}`, 'PATCH', values);

export const archiveVariant = (businessId: string, productId: string, variantId: string) =>
  api(`${one(businessId, productId)}/variants/${variantId}`, 'DELETE');

export const addProductImage = (businessId: string, productId: string, image: { url: string; sortOrder: number }) =>
  api(`${one(businessId, productId)}/images`, 'POST', image);

export const updateProductImage = (businessId: string, productId: string, imageId: string, image: { url?: string; sortOrder?: number }) =>
  api(`${one(businessId, productId)}/images/${imageId}`, 'PATCH', image);

export const removeProductImage = (businessId: string, productId: string, imageId: string) =>
  api(`${one(businessId, productId)}/images/${imageId}`, 'DELETE');

export const getBranchAvailability = (businessId: string, productId: string) =>
  api<BranchProductAvailability[]>(`${one(businessId, productId)}/branches`);

export const setBranchAvailability = (businessId: string, productId: string, branchId: string, isAvailable: boolean) =>
  api(`${one(businessId, productId)}/branches/${branchId}/availability`, 'PUT', { isAvailable });
