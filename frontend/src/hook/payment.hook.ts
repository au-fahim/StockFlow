'use client';

import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import * as paymentApi from '@/api/payment.api';
import { errorMessage } from '@/libs/api';
import { notify } from '@/libs/notify';
import { orderKeys, paymentKeys, storefrontKeys } from '@/libs/query-keys';
import type { PayProvider } from '@/types/payment.type';

const CHECKS = 5;
const CHECK_EVERY_MS = 3000;

/** The online ways to pay that the store has set up. An empty list hides online payment. */
export function usePayProviders() {
  return useQuery({ queryKey: storefrontKeys.payProviders(), queryFn: paymentApi.getPayProviders });
}

/** Opens the payment page of the provider, so the customer leaves the shop when this succeeds. */
export function useStartPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ orderId, provider }: { orderId: string; provider: PayProvider }) => paymentApi.startPayment(orderId, provider),
    onSuccess: ({ url }, { orderId }) => {
      // A page restored by the Back button keeps its old state, so open the order instead.
      window.addEventListener('pageshow', (event) => {
        if (event.persisted) window.location.replace(`/dashboard/user/orders/${orderId}?payment=cancelled`);
      }, { once: true });
      window.location.assign(url);
    },
    onError: () => void queryClient.invalidateQueries({ queryKey: orderKeys.all }),
  });
}

/** The provider can need a few seconds to confirm a payment, so "done" is checked more than once. */
const readResult = async (orderId: string, outcome: string, signal: AbortSignal) => {
  for (let left = outcome === 'done' ? CHECKS : 1; left > 0 && !signal.aborted; left -= 1) {
    if ((await paymentApi.checkPayment(orderId)).paid) return true;
    if (left > 1) await new Promise((resolve) => setTimeout(resolve, CHECK_EVERY_MS));
  }
  return false;
};

/** The payment page sends the customer back with ?payment=…, and the server then finds out what really happened. True until that is done. */
export function usePaymentReturn(orderId: string) {
  const queryClient = useQueryClient();
  const outcome = useSearchParams().get('payment');
  const { data: paid, error, isPending } = useQuery({
    queryKey: paymentKeys.result(orderId, outcome),
    queryFn: outcome ? ({ signal }) => readResult(orderId, outcome, signal) : skipToken,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });

  useEffect(() => {
    if (!outcome || isPending) return;
    let active = true;
    if (error) notify.error(errorMessage(error, 'Could not check the payment.'));
    else if (paid) notify.success('Payment received. Thank you!');
    else if (outcome === 'done') notify.info('Your payment is still being confirmed. This page will show it once it arrives.');
    else notify.warning(outcome === 'cancelled' ? 'You left the payment page, so nothing was paid.' : 'The payment did not go through. You can try again.');
    // The address is cleaned last, so a paid order never shows its payment buttons again.
    void queryClient.invalidateQueries({ queryKey: orderKeys.all }).then(() => {
      if (!active) return;
      const url = new URL(window.location.href);
      url.searchParams.delete('payment');
      window.history.replaceState(null, '', `${url.pathname}${url.search}`);
    });
    return () => { active = false; };
  }, [outcome, isPending, error, paid, queryClient]);

  return outcome !== null;
}
