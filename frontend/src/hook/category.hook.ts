'use client';

import { useQuery } from '@tanstack/react-query';
import * as categoryApi from '@/api/category.api';
import { usePortalBusiness } from '@/components/portal/PortalAccess';
import { usePortalMutation } from '@/hook/portal-mutation.hook';
import { businessKeys, storefrontKeys } from '@/libs/query-keys';
import type { CategoryInput } from '@/schemas/product.schema';
import type { Category } from '@/types/product.type';

export function useBusinessCategories({ activeOnly = false } = {}) {
  const { id } = usePortalBusiness();
  return useQuery({ queryKey: businessKeys.categoryList(id, activeOnly), queryFn: () => categoryApi.getCategories(id, activeOnly) });
}

/** Products show the name of their category, so they are loaded again too. */
const useCategoryMutation = <Variables = void,>(mutationFn: (businessId: string, variables: Variables) => Promise<unknown>, success: (variables: Variables) => string) =>
  usePortalMutation(mutationFn, success, (businessId) => [businessKeys.categories(businessId), businessKeys.products(businessId), storefrontKeys.categories(), storefrontKeys.products()]);

export const useCreateCategory = () =>
  useCategoryMutation(
    (businessId, name: string) => categoryApi.createCategory(businessId, name),
    () => 'Category created.',
  );

export const useSaveCategory = (categoryId: string) =>
  useCategoryMutation(
    (businessId, values: CategoryInput) => categoryApi.updateCategory(businessId, categoryId, values),
    () => 'Category saved.',
  );

export const useToggleCategory = () =>
  useCategoryMutation(
    (businessId, { id, status }: Category) => categoryApi.updateCategory(businessId, id, { status: status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' }),
    ({ status }) => `Category ${status === 'ACTIVE' ? 'deactivated' : 'reactivated'}.`,
  );

export const useDeleteCategory = () =>
  useCategoryMutation(
    (businessId, categoryId: string) => categoryApi.deleteCategory(businessId, categoryId),
    () => 'Category deleted.',
  );
