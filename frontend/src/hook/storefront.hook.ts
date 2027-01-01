'use client';

import { queryOptions, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import * as reviewApi from '@/api/review.api';
import * as storefrontApi from '@/api/storefront.api';
import { notify } from '@/libs/notify';
import { customerKeys, storefrontKeys } from '@/libs/query-keys';
import type { ReviewInput } from '@/schemas/storefront.schema';
import type { ProductFilters, StoreProduct } from '@/types/storefront.type';

const HOME_PAGE_SIZE = 100;
const HOME_PAGES = 5;

const storefrontQuery = queryOptions({ queryKey: storefrontKeys.detail(), queryFn: storefrontApi.getStorefront });

/** The other shop addresses contain the store's slug, so they share one request for the store. */
export const storeSlug = async (client: QueryClient) => (await client.ensureQueryData(storefrontQuery)).slug;

/** For "Try again": one press loads every part of the open page that failed, because they often fail together. */
export function useRetryShop() {
  const queryClient = useQueryClient();
  return () => void queryClient.refetchQueries({ queryKey: storefrontKeys.all, type: 'active', predicate: ({ state }) => state.status === 'error' });
}

export function useStorefront() {
  return useQuery(storefrontQuery);
}

export function useCategories() {
  return useQuery({
    queryKey: storefrontKeys.categories(),
    queryFn: async ({ client }) => storefrontApi.getCategories(await storeSlug(client)),
  });
}

/** One page of products with its page details. Price and stock change, so opening a page always checks them again. */
export function useProducts(filters: ProductFilters, enabled = true) {
  return useQuery({
    queryKey: storefrontKeys.productList(filters),
    queryFn: async ({ client }) => storefrontApi.getProducts(await storeSlug(client), filters),
    enabled,
    staleTime: 0,
  });
}

/** The home page groups are saved as product IDs, so the products themselves are collected here, 500 at most. */
export function useHomeProducts() {
  return useQuery({
    queryKey: storefrontKeys.homeProducts(),
    queryFn: async ({ client }): Promise<StoreProduct[]> => {
      const slug = await storeSlug(client);
      const load = (page: number) => storefrontApi.getProducts(slug, { page, limit: HOME_PAGE_SIZE });
      const first = await load(1);
      const pages = Math.min(first.meta?.totalPages ?? 1, HOME_PAGES);
      const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, index) => load(index + 2)));
      return [first, ...rest].flatMap(({ data }) => data);
    },
    staleTime: 0,
  });
}

export function useProduct(productSlug: string) {
  return useQuery({
    queryKey: storefrontKeys.product(productSlug),
    queryFn: async ({ client }) => storefrontApi.getProduct(await storeSlug(client), productSlug),
    staleTime: 0,
  });
}

export function useProductReviews(productSlug: string, page: number) {
  return useQuery({
    queryKey: storefrontKeys.reviewPage(productSlug, page),
    queryFn: async ({ client }) => storefrontApi.getProductReviews(await storeSlug(client), productSlug, page),
    staleTime: 0,
  });
}

/** Tells whether the signed-in customer may review the product, and the review already written. */
export function useMyReview(productId: string, enabled: boolean) {
  return useQuery({ queryKey: customerKeys.review(productId), queryFn: () => reviewApi.getMyReview(productId), enabled, staleTime: 0 });
}

type ReviewedProduct = Pick<StoreProduct, 'id' | 'slug'>;

const useReviewMutation = <Variables,>({ id, slug }: ReviewedProduct, mutationFn: (variables: Variables) => Promise<unknown>, success: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      notify.success(success);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: customerKeys.review(id) }),
        queryClient.invalidateQueries({ queryKey: storefrontKeys.reviews(slug) }),
      ]);
    },
  });
};

export const useSaveReview = (product: ReviewedProduct) =>
  useReviewMutation(product, (values: ReviewInput) => reviewApi.saveReview(product.id, values), 'Thank you. Your review is saved.');

export const useRemoveReview = (product: ReviewedProduct) =>
  useReviewMutation(product, () => reviewApi.removeReview(product.id), 'Your review is deleted.');
