'use client';

import { useQuery } from '@tanstack/react-query';
import * as returnApi from '@/api/return.api';
import { usePortalBusiness } from '@/components/portal/PortalAccess';
import { stockKeys } from '@/hook/inventory.hook';
import { usePortalMutation } from '@/hook/portal-mutation.hook';
import { businessKeys } from '@/libs/query-keys';
import type { InspectedItem } from '@/schemas/return.schema';

/** The returns of the open business. The server sends those of every business the person works for. */
export function useBusinessReturns() {
  const { id } = usePortalBusiness();
  return useQuery({
    queryKey: businessKeys.returns(id),
    queryFn: returnApi.getReturns,
    select: (requests) => requests.filter(({ businessId }) => businessId === id),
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
