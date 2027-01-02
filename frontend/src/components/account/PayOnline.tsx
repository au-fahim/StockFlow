'use client';

import { CreditCard, Smartphone, type LucideIcon } from 'lucide-react';
import ErrorState from '@/components/shared/ErrorState';
import { usePayProviders, useStartPayment } from '@/hook/payment.hook';
import type { PayProvider } from '@/types/payment.type';

export const providerInfo: Record<PayProvider, { label: string; note: string; icon: LucideIcon }> = {
  stripe: { label: 'Card (Stripe)', note: 'Visa, Mastercard and other cards. You can save your card for next time.', icon: CreditCard },
  sslcommerz: { label: 'SSLCOMMERZ', note: 'Local cards, mobile banking and internet banking.', icon: Smartphone },
};

export default function PayOnline({ orderId }: { orderId: string }) {
  const providers = usePayProviders();
  const pay = useStartPayment();
  // The browser is already on its way to the payment page after a success.
  const busy = pay.isPending || pay.isSuccess;

  if (providers.isPending) return <p role="status" className="mt-4 text-muted">Loading ways to pay…</p>;
  if (!providers.data) return <ErrorState error={providers.error} message="The ways to pay online could not be loaded." onRetry={() => void providers.refetch()} className="mt-4" />;
  if (!providers.data.length) return <p className="mt-4 text-muted">Online payment is not available right now. Contact the store for help.</p>;
  return (
    <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
      {providers.data.map((provider) => (
        <button key={provider} type="button" disabled={busy} onClick={() => pay.mutate({ orderId, provider })} className="btn btn-primary disabled:opacity-50">
          {busy ? 'Opening payment…' : `Pay with ${providerInfo[provider].label}`}
        </button>
      ))}
    </div>
  );
}
