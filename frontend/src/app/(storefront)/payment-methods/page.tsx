import type { Metadata } from 'next';
import InfoPage from '@/components/layout/InfoPage';

export const metadata: Metadata = { title: 'Payment methods' };

export default function PaymentMethodsPage() {
  return (
    <InfoPage
      currentHref="/payment-methods"
      title="Payment methods"
      intro="Pay securely with the method that suits you."
      sections={[
        { heading: 'Cash', body: <p>Pay the branch when you pick up your order, or pay on delivery.</p> },
        { heading: 'Online payment', body: <p>When online payment is available, checkout also offers cards through Stripe, or local cards, mobile banking and internet banking through SSLCOMMERZ. Pay within 30 minutes, or the order closes and its items go back on sale.</p> },
        { heading: 'Saved cards', body: <p>You can save a card on the Stripe payment page and remove it later from your account.</p> },
        { heading: 'Security', body: <p>You enter your card on the payment service&apos;s own page. This shop never sees or stores the full card number.</p> },
      ]}
    />
  );
}
