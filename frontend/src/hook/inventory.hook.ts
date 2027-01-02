'use client';

import { keepPreviousData, skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import * as inventoryApi from '@/api/inventory.api';
import { usePortalBusiness } from '@/components/portal/PortalAccess';
import { usePortalMutation } from '@/hook/portal-mutation.hook';
import { businessKeys, storefrontKeys } from '@/libs/query-keys';
import type { StockAdjustmentInput } from '@/schemas/inventory.schema';
import type { AdjustmentFilters, LedgerFilters } from '@/types/inventory.type';
import { allPages } from '@/utils/pages';

const PAGE_SIZE = 20;
const LEDGER_PAGE_SIZE = 25;

/** What changes when stock moves. The shop shows quantities too. */
export const stockKeys = (businessId: string) => [businessKeys.stock(businessId), storefrontKeys.products()];

/** All stock of one branch. Every sale changes it, so it is loaded again each time it is shown. Pass an empty ID while no branch is chosen. */
export function useBranchStock(branchId: string) {
  const { id } = usePortalBusiness();
  return useQuery({
    queryKey: businessKeys.branchStock(id, branchId),
    queryFn: branchId ? () => allPages((paging) => inventoryApi.getBranchStock(id, branchId, paging)) : skipToken,
    staleTime: 0,
  });
}

export function useStockBalance(branchId: string, variantId: string) {
  const { id } = usePortalBusiness();
  return useQuery({ queryKey: businessKeys.stockBalance(id, branchId, variantId), queryFn: () => inventoryApi.getStockBalance(id, branchId, variantId), staleTime: 0 });
}

export function useVariantAvailability(variantId: string) {
  const { id } = usePortalBusiness();
  return useQuery({ queryKey: businessKeys.variantAvailability(id, variantId), queryFn: () => inventoryApi.getVariantAvailability(id, variantId), staleTime: 0 });
}

export function useStockLedger(branchId: string, wanted: Omit<LedgerFilters, 'limit'>) {
  const { id } = usePortalBusiness();
  const filters = { ...wanted, limit: LEDGER_PAGE_SIZE };
  return useQuery({
    queryKey: businessKeys.stockLedger(id, branchId, filters),
    queryFn: () => inventoryApi.getStockLedger(id, branchId, filters),
    placeholderData: keepPreviousData,
  });
}

/** Requests of one branch, or of every branch the person may see. */
export function useAdjustments(page: number, branchId?: string) {
  const { id } = usePortalBusiness();
  const filters: AdjustmentFilters = { page, limit: PAGE_SIZE, branchId };
  return useQuery({
    queryKey: businessKeys.adjustmentList(id, filters),
    queryFn: () => inventoryApi.getAdjustments(id, filters),
    placeholderData: keepPreviousData,
  });
}

/** Loads the quantities and requests on the page again. */
export function useReloadStock() {
  const { id } = usePortalBusiness();
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: businessKeys.stock(id) });
}

export const useRequestAdjustment = (branchId: string, variantId: string) =>
  usePortalMutation(
    (businessId, values: StockAdjustmentInput) => inventoryApi.requestAdjustment(businessId, { branchId, variantId, ...values }),
    () => 'Adjustment request submitted for review.',
    (businessId) => [businessKeys.stock(businessId)],
  );

export const useApproveAdjustment = () =>
  usePortalMutation(
    (businessId, requestId: string) => inventoryApi.approveAdjustment(businessId, requestId),
    () => 'Stock adjustment approved.',
    stockKeys,
  );

export const useRejectAdjustment = () =>
  usePortalMutation(
    (businessId, { id, reason }: { id: string; reason: string }) => inventoryApi.rejectAdjustment(businessId, id, reason),
    () => 'Stock adjustment rejected.',
    (businessId) => [businessKeys.stock(businessId)],
  );
