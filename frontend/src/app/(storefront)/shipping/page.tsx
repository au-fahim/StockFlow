import type { Metadata } from 'next';
import InfoPage from '@/components/layout/InfoPage';

export const metadata: Metadata = { title: 'Shipping information' };

export default function ShippingPage() {
  return (
    <InfoPage
      currentHref="/shipping"
      title="Shipping information"
      intro="The delivery charge depends on your address and the branch. You see it at checkout before you place the order. Picking up from the branch is free."
      sections={[
        { heading: 'Processing time', body: <p>Orders are packed and dispatched within 1–2 business days.</p> },
        { heading: 'Delivery times', body: <p>Inside Dhaka: 1–3 business days. Outside Dhaka: 3–5 business days.</p> },
        { heading: 'Tracking', body: <p>Sign in and open My Orders to see the current status of your order.</p> },
      ]}
    />
  );
}
