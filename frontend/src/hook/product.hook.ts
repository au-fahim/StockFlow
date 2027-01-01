'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import * as productApi from '@/api/product.api';
import { usePortalBusiness } from '@/components/portal/PortalAccess';
import { usePortalMutation } from '@/hook/portal-mutation.hook';
import { businessKeys, storefrontKeys } from '@/libs/query-keys';
import type { CatalogProductInput, ProductDetailsInput, VariantInput } from '@/schemas/product.schema';
import type { BranchProductAvailability, Product, ProductImage, ProductVariant } from '@/types/product.type';
import { allPages } from '@/utils/pages';

const PAGE_SIZE = 20;

/** One page of the catalog with its page details. */
export function useCatalogProducts(search: string, page: number) {
  const { id } = usePortalBusiness();
  const filters = { page, limit: PAGE_SIZE, ...(search ? { search } : {}) };
  return useQuery({
    queryKey: businessKeys.productList(id, filters),
    queryFn: () => productApi.getBusinessProducts(id, filters),
    placeholderData: keepPreviousData,
  });
}

const allProductsQuery = (businessId: string) => ({
  queryKey: businessKeys.allProducts(businessId),
  queryFn: () => allPages((paging) => productApi.getBusinessProducts(businessId, paging)),
});

/** Every product of the business. */
export function useAllProducts() {
  const { id } = usePortalBusiness();
  return useQuery(allProductsQuery(id));
}

const namesOf = (withSku: boolean) => (products: Product[]) =>
  new Map(products.flatMap(({ name, sku, variants }) => variants.map(({ id, variantName }) => [id, [name, variantName, ...(withSku ? [sku] : [])].join(' · ')] as const)));
const shortNames = namesOf(false);
const fullNames = namesOf(true);

/** Stock endpoints return only variant IDs, so names are looked up in the catalog. Until they are known, a short ID is shown. */
export function useVariantNames({ withSku = false } = {}) {
  const { id } = usePortalBusiness();
  const { data: names } = useQuery({ ...allProductsQuery(id), select: withSku ? fullNames : shortNames });
  return (variantId: string) => names?.get(variantId) ?? `Variant ${variantId.slice(0, 8)}`;
}

export function useProduct(productId: string) {
  const { id } = usePortalBusiness();
  return useQuery({ queryKey: businessKeys.product(id, productId), queryFn: () => productApi.getProduct(id, productId) });
}

/** Branches can open or close on another page, so this is loaded again each time it is shown. */
export function useProductBranches(productId: string) {
  const { id } = usePortalBusiness();
  return useQuery({ queryKey: businessKeys.productBranches(id, productId), queryFn: () => productApi.getBranchAvailability(id, productId), staleTime: 0 });
}

const useProductMutation = <Variables = void, Result = unknown>(mutationFn: (businessId: string, variables: Variables) => Promise<Result>, success: (variables: Variables) => string) =>
  usePortalMutation(mutationFn, success, (businessId) => [businessKeys.products(businessId), storefrontKeys.products()]);

/** The API accepts only active categories, so a product in an inactive one is saved without sending it again. */
const changedDetails = (product: Product, { categoryId, ...details }: Partial<ProductDetailsInput>) => ({
  ...details,
  ...(categoryId !== product.categoryId ? { categoryId } : {}),
});

/** Saves the short form of the catalog. Pass the product to change it, or null to create a draft. */
export const useSaveCatalogProduct = (product: Product | null) =>
  useProductMutation(
    async (businessId, values: CatalogProductInput) => {
      if (!product) return productApi.createProduct(businessId, values);
      const { imageUrl, variantName, basePrice, barcode, ...details } = values;
      const [firstVariant] = product.variants;
      const [firstImage] = product.images;
      await productApi.updateProduct(businessId, product.id, changedDetails(product, details));
      if (firstVariant) await productApi.updateVariant(businessId, product.id, firstVariant.id, { variantName, basePrice, barcode });
      if (!imageUrl || imageUrl === firstImage?.url) return;
      if (firstImage) await productApi.updateProductImage(businessId, product.id, firstImage.id, { url: imageUrl });
      else await productApi.addProductImage(businessId, product.id, { url: imageUrl, sortOrder: 0 });
    },
    () => (product ? 'Product details updated.' : 'Product saved as a draft.'),
  );

export const useSaveProductDetails = (product: Product) =>
  useProductMutation(
    (businessId, values: ProductDetailsInput) => productApi.updateProduct(businessId, product.id, changedDetails(product, values)),
    () => 'Product saved.',
  );

/** Takes a published product off sale and publishes a draft. */
export const useTogglePublished = () =>
  useProductMutation(
    (businessId, { id, status }: Product) => productApi.setProductStatus(businessId, id, status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED'),
    ({ status }) => (status === 'PUBLISHED' ? 'Product moved to draft.' : 'Product published.'),
  );

export const useArchiveProduct = () =>
  useProductMutation(
    (businessId, { id }: Product) => productApi.archiveProduct(businessId, id),
    () => 'Product archived.',
  );

export const useSetBranchAvailability = (product: Product) =>
  useProductMutation(
    (businessId, { branchId, isAvailable }: BranchProductAvailability) => productApi.setBranchAvailability(businessId, product.id, branchId, !isAvailable),
    ({ branchName, isAvailable }) => `${product.name} is ${isAvailable ? 'unavailable' : 'available'} at ${branchName}.`,
  );

/** Pass the variant to change it, or null to add one. */
export const useSaveVariant = (productId: string, variant: ProductVariant | null) =>
  useProductMutation(
    (businessId, values: VariantInput) => (variant ? productApi.updateVariant(businessId, productId, variant.id, values) : productApi.createVariant(businessId, productId, values)),
    () => 'Variant saved.',
  );

export const useArchiveVariant = (productId: string) =>
  useProductMutation(
    (businessId, variantId: string) => productApi.archiveVariant(businessId, productId, variantId),
    () => 'Variant archived.',
  );

/** Adds an image after the ones the product already has. */
export const useAddProductImage = ({ id, images }: Product) =>
  useProductMutation(
    (businessId, url: string) => productApi.addProductImage(businessId, id, { url, sortOrder: images.length ? images[images.length - 1].sortOrder + 1 : 0 }),
    () => 'Image added.',
  );

export const useOrderProductImages = (productId: string) =>
  useProductMutation(
    async (businessId, images: ProductImage[]) => {
      for (const [sortOrder, image] of images.entries()) {
        if (image.sortOrder !== sortOrder) await productApi.updateProductImage(businessId, productId, image.id, { sortOrder });
      }
    },
    () => 'Image order saved.',
  );

export const useRemoveProductImage = (productId: string) =>
  useProductMutation(
    (businessId, imageId: string) => productApi.removeProductImage(businessId, productId, imageId),
    () => 'Image removed.',
  );
