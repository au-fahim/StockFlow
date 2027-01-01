import { api, apiPage } from '@/libs/api';
import type { ProductFilters, ReviewPage, StoreCategory, Storefront, StoreProduct, StoreProductDetail } from '@/types/storefront.type';

export const getStorefront = () => api<Storefront>('/storefront');

export const getCategories = (storeSlug: string) => api<StoreCategory[]>(`/storefront/${storeSlug}/categories`);

export const getProducts = (storeSlug: string, filters: ProductFilters) => {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(filters)) if (value) query.set(name, String(value));
  return apiPage<StoreProduct[]>(`/storefront/${storeSlug}/products?${query}`);
};

export const getProduct = (storeSlug: string, productSlug: string) => api<StoreProductDetail>(`/storefront/${storeSlug}/products/${productSlug}`);

export const getProductReviews = (storeSlug: string, productSlug: string, page: number) =>
  api<ReviewPage>(`/storefront/${storeSlug}/products/${productSlug}/reviews?page=${page}`);
