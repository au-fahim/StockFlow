'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import * as returnApi from '@/api/return.api';
import { usePortalBusiness } from '@/components/portal/PortalAccess';
import { stockKeys } from '@/hook/inventory.hook';
import { usePortalMutation } from '@/hook/portal-mutation.hook';
import { businessKeys } from '@/libs/query-keys';
import type { InspectedItem } from '@/schemas/return.schema';

const PAGE_SIZE = 20;

export function useBusinessReturns(page: number) {
  const { id } = usePortalBusiness();
  const paging = { page, limit: PAGE_SIZE };
  return useQuery({
    queryKey: businessKeys.returnList(id, paging),
    queryFn: () => returnApi.getReturns(id, paging),
    placeholderData: keepPreviousData,
    staleTime: 0,
  });
}

const useReturnMutation = <Variables = void>(mutationFn: (variables: Variables) => Promise<unknown>, success: string) =>
  usePortalMutation((_businessId, variables: Variables) => mutationFn(variables), () => success, (businessId) => [businessKeys.returns(businessId)]);

export const useInspectReturn = (returnId: string) =>
  useReturnMutation((items: InspectedItem[]) => returnApi.inspectReturn(returnId, items), 'Return inspected.');

/** Puts sellable items back in stock and opens the refund. */
export const useApproveReturn = (returnId: string) =>
  usePortalMutation(
    () => returnApi.approveReturn(returnId),
    () => 'Return approved. Stock and a pending refund were recorded.',
    (businessId) => [businessKeys.returns(businessId), businessKeys.refunds(businessId), businessKeys.orders(businessId), ...stockKeys(businessId)],
  );

export const useRejectReturn = (returnId: string) => useReturnMutation((note: string) => returnApi.rejectReturn(returnId, note), 'Return rejected.');

export const useCompleteReturn = (returnId: string) => useReturnMutation(() => returnApi.completeReturn(returnId), 'Return completed.');
