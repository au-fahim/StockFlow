'use client';

import Link from 'next/link';
import { useState } from 'react';
import OrderPlaced, { type PlacedSummary } from '@/components/checkout/OrderPlaced';
import CheckoutForm from '@/components/forms/CheckoutForm';
import ErrorState from '@/components/shared/ErrorState';
import { Loading } from '@/components/ui/States';
import { useCheckoutSignIn } from '@/hook/checkout.hook';
import { useAddresses } from '@/hook/customer.hook';
import { useStorefront } from '@/hook/storefront.hook';
import { useCart } from '@/providers/CartContext';

export default function CheckoutPage() {
  const { cartItems } = useCart();
  const store = useStorefront();
  const addresses = useAddresses();
  const [placed, setPlaced] = useState<PlacedSummary | null>(null);
  const signedOut = useCheckoutSignIn(addresses.error);

  if (placed) return <OrderPlaced {...placed} />;
  if (!cartItems.length) {
    return (
      <main className="container mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="font-display text-4xl">Your bag is empty</h1>
        <Link href="/shop" className="btn btn-primary mt-6">Browse products</Link>
      </main>
    );
  }
  const problem = !signedOut && ((!store.data && store.error) || (!addresses.data && addresses.error));
  const retry = () => [store, addresses].forEach((query) => { if (query.isError) void query.refetch(); });
  return (
    <main className="container mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <p className="eyebrow">Checkout</p>
      <h1 className="mt-2 font-display text-4xl">Place your order</h1>
      {store.data && addresses.data
        ? <CheckoutForm branches={store.data.branches} addresses={addresses.data} onPlaced={setPlaced} />
        : problem
          ? <ErrorState error={problem} onRetry={retry} className="mt-5 rounded-xl border border-red-200 bg-card p-4 text-red-700" />
          : <Loading label="Loading checkout…" className="mt-8 rounded-2xl border border-line bg-card p-5" />}
    </main>
  );
}
