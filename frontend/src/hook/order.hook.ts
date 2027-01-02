'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import * as orderApi from '@/api/order.api';
import { ApiError } from '@/libs/api';
import { ORDER_EVENTS, onLive } from '@/libs/live';
import { notify } from '@/libs/notify';
import { orderKeys, returnKeys } from '@/libs/query-keys';

const PAGE_SIZE = 10;

export function useMyOrders(page: number) {
  const paging = { page, limit: PAGE_SIZE };
  return useQuery({ queryKey: orderKeys.list(paging), queryFn: () => orderApi.getMyOrders(paging), placeholderData: keepPreviousData, staleTime: 0 });
}

const notFound = (error: unknown) => error instanceof ApiError && (error.status === 404 || error.status === 400);

/** An order of the customer, or null when the address names none of theirs. */
export function useMyOrder(orderId: string) {
  return useQuery({
    queryKey: orderKeys.detail(orderId),
    queryFn: () => orderApi.getMyOrder(orderId).catch((error: unknown) => {
      if (notFound(error)) return null;
      throw error;
    }),
    staleTime: 0,
  });
}

export function useOrderPayments(orderId: string) {
  return useQuery({ queryKey: orderKeys.payments(orderId), queryFn: () => orderApi.getOrderPayments(orderId), staleTime: 0 });
}

/** Keeps the open orders and returns up to date while the store works on them. */
export function useLiveOrders() {
  const queryClient = useQueryClient();
  useEffect(() => onLive(ORDER_EVENTS, () => {
    void queryClient.invalidateQueries({ queryKey: orderKeys.all });
    void queryClient.invalidateQueries({ queryKey: returnKeys.all });
  }), [queryClient]);
}

export function useCancelOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: orderApi.cancelOrder,
    onSuccess: () => notify.success('Order cancelled'),
    // Also after a refusal: the branch may have confirmed the order in the meantime.
    onSettled: () => queryClient.invalidateQueries({ queryKey: orderKeys.all }),
  });
}

/** Looks for an order number among the customer's own orders. */
export function useFindOrder() {
  return useMutation({
    mutationFn: async (orderNumber: string) => (await orderApi.getMyOrders({ page: 1, limit: 1, orderNumber })).data[0] ?? null,
    meta: { handles401: true },
  });
}
