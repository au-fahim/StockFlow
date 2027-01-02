'use client';

import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { useRef } from 'react';
import * as posApi from '@/api/pos.api';
import { usePortalBusiness } from '@/components/portal/PortalAccess';
import { stockKeys } from '@/hook/inventory.hook';
import { usePortalMutation } from '@/hook/portal-mutation.hook';
import { ApiError } from '@/libs/api';
import { businessKeys } from '@/libs/query-keys';
import type { SaleInput } from '@/schemas/pos.schema';

const PAGE_SIZE = 100;

/** What the branch can sell now. Other tills and online orders change it, so it is loaded again each time it is shown. */
export function usePosProducts(branchId: string, search: string, page: number) {
  const { id } = usePortalBusiness();
  const filters = { page, limit: PAGE_SIZE, search };
  return useQuery({
    queryKey: businessKeys.posProducts(id, branchId, filters),
    queryFn: () => posApi.getPosProducts(id, branchId, filters),
    placeholderData: keepPreviousData,
    staleTime: 0,
  });
}

export function usePosSummary(branchId: string) {
  const { id } = usePortalBusiness();
  return useQuery({ queryKey: businessKeys.posSummary(id, branchId), queryFn: () => posApi.getPosSummary(id, branchId), staleTime: 0 });
}

export function useProductByBarcode(branchId: string) {
  const { id } = usePortalBusiness();
  return useMutation({ mutationFn: (barcode: string) => posApi.getProductByBarcode(id, branchId, barcode) });
}

const sameItems = (items: SaleInput['items']) => JSON.stringify([...items].sort((left, right) => left.variantId.localeCompare(right.variantId)));

/** Completes a cash sale. When the answer got lost, trying again returns the sale that went through instead of making a second one. */
export function useCompleteSale(branchId: string) {
  const attempt = useRef<{ items: string; key: string } | null>(null);
  return usePortalMutation(
    async (businessId, sale: SaleInput) => {
      const items = sameItems(sale.items);
      if (attempt.current?.items !== items) {
        const check = await posApi.validateCart(businessId, branchId, sale.items);
        if (!check.valid) {
          const unavailable = check.items.filter(({ available }) => !available).map(({ productName }) => productName).join(', ');
          throw new Error(`Insufficient stock for: ${unavailable || 'one or more items'}. Refresh stock and update the cart.`);
        }
        attempt.current = { items, key: crypto.randomUUID() };
      }
      try {
        const order = await posApi.createSale(businessId, { ...sale, branchId, idempotencyKey: attempt.current.key });
        attempt.current = null;
        return order;
      } catch (error) {
        // A refused sale does not exist, so the next try checks the stock again. Any other failure may hide a sale that went through.
        if (error instanceof ApiError && error.status < 500) attempt.current = null;
        throw error;
      }
    },
    (_sale, { orderNumber }) => `Sale ${orderNumber} completed and recorded as paid in cash.`,
    (businessId) => [businessKeys.orders(businessId), ...stockKeys(businessId)],
  );
}
