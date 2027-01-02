'use client';

import { useEffect, useState } from 'react';
import { api, errorMessage } from '@/libs/api';
import { notify } from '@/libs/notify';

export type PayProvider = 'stripe' | 'sslcommerz';
export const providerInfo: Record<PayProvider, { label: string; note: string }> = {
  stripe: { label: 'Card (Stripe)', note: 'Visa, Mastercard and other cards. You can save your card for next time.' },
  sslcommerz: { label: 'SSLCOMMERZ', note: 'Local cards, mobile banking and internet banking.' },
};

/** The online ways to pay that the store has set up. Empty hides online payment. */
export function usePayProviders() {
  const [providers, setProviders] = useState<PayProvider[]>([]);
  useEffect(() => {
    let active = true;
    api<PayProvider[]>('/payments/providers').then((list) => { if (active) setProviders(list); }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  return providers;
}

/** Opens the payment page of the provider. */
export const goToPayment = async (orderId: string, provider: PayProvider) => {
  const { url } = await api<{ url: string }>(`/me/orders/${orderId}/pay`, 'POST', { provider });
  // A page restored by the Back button keeps its old state, so open the order instead.
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) window.location.replace(`/dashboard/user/orders/${orderId}?payment=cancelled`);
  }, { once: true });
  window.location.assign(url);
};

export default function PayOnline({ orderId, onProblem }: { orderId: string; onProblem: () => void }) {
  const providers = usePayProviders();
  const [busy, setBusy] = useState(false);
  const pay = async (provider: PayProvider) => {
    setBusy(true);
    try {
      await goToPayment(orderId, provider);
    } catch (problem) {
      notify.error(errorMessage(problem, 'Could not open the payment page.'));
      setBusy(false);
      onProblem();
    }
  };
  if (!providers.length) return <p className="mt-4 text-muted">Online payment is not available right now. Contact the store for help.</p>;
  return (
    <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
      {providers.map((provider) => (
        <button key={provider} type="button" disabled={busy} onClick={() => void pay(provider)} className="btn btn-primary disabled:opacity-50">
          {busy ? 'Opening payment…' : `Pay with ${providerInfo[provider].label}`}
        </button>
      ))}
    </div>
  );
}
