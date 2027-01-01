'use client';

import { useQuery } from '@tanstack/react-query';
import { getBusinessProducts } from '@/api/product.api';
import { usePortalBusiness } from '@/components/portal/PortalAccess';
import { businessKeys } from '@/libs/query-keys';

const PAGE_SIZE = 100;

/** Every product of the business. The API sends at most 100 at a time. */
export function useAllProducts() {
  const { id } = usePortalBusiness();
  return useQuery({
    queryKey: businessKeys.allProducts(id),
    queryFn: async () => {
      const first = await getBusinessProducts(id, 1, PAGE_SIZE);
      const pages = first.meta?.totalPages ?? 1;
      const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, index) => getBusinessProducts(id, index + 2, PAGE_SIZE)));
      return [first, ...rest].flatMap(({ data }) => data);
    },
  });
}
