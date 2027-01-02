'use client';

import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import * as orderApi from '@/api/order.api';
import { ORDER_EVENTS, onLive } from '@/libs/live';
import { notify } from '@/libs/notify';
import { orderKeys, returnKeys } from '@/libs/query-keys';

const myOrdersQuery = queryOptions({ queryKey: orderKeys.mine(), queryFn: orderApi.getMyOrders, staleTime: 0 });

export function useMyOrders() {
  return useQuery(myOrdersQuery);
}

/** One of the customer's latest orders, or null when it is not among them. */
export function useMyOrder(orderId: string) {
  return useQuery({ ...myOrdersQuery, select: (orders) => orders.find((order) => order.id === orderId) ?? null });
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

/** Looks for an order number among the customer's latest orders. */
export function useFindOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (orderNumber: string) =>
      (await queryClient.fetchQuery(myOrdersQuery)).find((order) => order.orderNumber.toUpperCase() === orderNumber) ?? null,
    meta: { handles401: true },
  });
}
