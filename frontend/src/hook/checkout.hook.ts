'use client';

import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import * as checkoutApi from '@/api/checkout.api';
import { ApiError, isSignedOut } from '@/libs/api';
import { forgetOrderKey, newOrderKey, savedOrderKey } from '@/libs/order-key';
import { checkoutKeys, orderKeys } from '@/libs/query-keys';
import type { CheckoutItem, CheckoutRequest } from '@/types/checkout.type';
import { storeSlug } from './storefront.hook';

export const OUT_OF_STOCK = 'Product out of stock from this branch, please try another branch';
const CLOSED = ['CANCELLED', 'REJECTED', 'EXPIRED'];
const LOGIN = `/login?next=${encodeURIComponent('/checkout')}`;

/** Sends a customer whose sign-in ended to the login page, which brings them back to checkout. True while that happens. */
export function useCheckoutSignIn(error: unknown) {
  const router = useRouter();
  const signedOut = isSignedOut(error);
  useEffect(() => {
    if (signedOut) router.replace(LOGIN);
  }, [signedOut, router]);
  return signedOut;
}

/** Prices, stock and delivery for the current choices. An earlier answer is never reused, because all three can change. */
export function useCheckoutQuote(request: CheckoutRequest | null) {
  return useQuery({
    queryKey: checkoutKeys.quote(request),
    queryFn: request ? () => checkoutApi.getQuote(request) : skipToken,
    staleTime: 0,
    gcTime: 0,
  });
}

/** The branches that have the whole bag, to suggest when the chosen one does not. */
export function usePickupBranches(items: CheckoutItem[], enabled: boolean) {
  return useQuery({
    queryKey: checkoutKeys.pickupBranches(items),
    queryFn: async ({ client }) => checkoutApi.getPickupBranches(await storeSlug(client), items),
    enabled,
    staleTime: 0,
  });
}

const sendOrder = async ({ request, branchId }: { request: CheckoutRequest; branchId: string }) => {
  const key = savedOrderKey(request);
  if (key) {
    const placed = await checkoutApi.placeOrder(request, branchId, key);
    if (!CLOSED.includes(placed.orderStatus)) return placed;
  }
  return checkoutApi.placeOrder(request, branchId, newOrderKey(request));
};

class StockChangedError extends Error {
  constructor() {
    super('The stock changed while you were ordering. We checked it again, so please review your order.');
  }
}

export function usePlaceOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (order: { request: CheckoutRequest; branchId: string }) =>
      sendOrder(order).catch((error: unknown) => {
        throw error instanceof ApiError && (error.status === 409 || error.message === OUT_OF_STOCK) ? new StockChangedError() : error;
      }),
    meta: { handles401: true },
    onSuccess: () => {
      forgetOrderKey();
      void queryClient.invalidateQueries({ queryKey: orderKeys.all });
    },
    onError: (error) => {
      if (error instanceof StockChangedError) void queryClient.resetQueries({ queryKey: checkoutKeys.all });
    },
  });
}
