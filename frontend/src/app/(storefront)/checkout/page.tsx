'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ApiError, api } from '@/libs/api';
import { useCart } from '@/providers/CartContext';
import { formatPrice } from '@/libs/site';

type Address = { id: string; label: string | null; recipientName: string; phone: string; line1: string; city: string; isDefault: boolean };
type Order = { orderNumber: string };

export default function CheckoutPage() {
  const router = useRouter();
  const { cartItems, clearCart } = useCart();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressId, setAddressId] = useState('');
  const [fulfillment, setFulfillment] = useState<'PICKUP' | 'DELIVERY'>('PICKUP');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState<Order | null>(null);
  useEffect(() => {
    let active = true;
    void api('/auth/me').then(() => api<Address[]>('/me/addresses')).then((rows) => { if (active) { setAddresses(rows); setAddressId(rows.find((row) => row.isDefault)?.id ?? rows[0]?.id ?? ''); } }).catch((reason: unknown) => {
      if (!active) return;
      if (reason instanceof ApiError && reason.status === 401) router.replace(`/login?next=${encodeURIComponent('/checkout')}`);
      else setError(reason instanceof Error ? reason.message : 'Could not load customer account.');
    });
    return () => { active = false; };
  }, [router]);
  const placeOrder = async () => {
    setBusy(true); setError('');
    try {
      if (!cartItems.length || cartItems.some((item) => !item.variantId || !item.branchId)) throw new Error('Your cart contains an item that is no longer available. Return to the shop and add it again.');
      const branchId = cartItems[0].branchId!;
      if (cartItems.some((item) => item.branchId !== branchId)) throw new Error('Items must come from one branch. Clear your bag and shop from the same branch.');
      await api('/cart', 'DELETE');
      for (const item of cartItems) await api('/cart/items', 'POST', { branchId, variantId: item.variantId, quantity: item.quantity });
      const headers = { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() };
      const payload = JSON.stringify({ fulfillmentType: fulfillment, branchId, ...(fulfillment === 'DELIVERY' ? { addressId, paymentMethod: 'COD' } : { paymentMethod: 'PAY_AT_PICKUP' }) });
      const callCheckout = () => fetch('/api/v1/checkout', { method: 'POST', credentials: 'same-origin', headers, body: payload });
      let response = await callCheckout();
      if (response.status === 401) {
        const refreshed = await fetch('/api/v1/auth/refresh', { method: 'POST', credentials: 'same-origin' });
        if (refreshed.ok) response = await callCheckout();
      }
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.message || 'Checkout failed. Review your cart and try again.');
      setOrder(body.data as Order); clearCart();
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) router.replace(`/login?next=${encodeURIComponent('/checkout')}`);
      else setError(reason instanceof Error ? reason.message : 'Could not place order.');
    } finally { setBusy(false); }
  };
  if (order) return <main className="container mx-auto max-w-xl px-4 py-24 text-center"><h1 className="font-display text-4xl">Order placed</h1><p className="mt-4 text-muted">Order number <strong className="text-ink">{order.orderNumber}</strong></p><p className="mt-2 text-sm text-muted">The branch will confirm your order. Payment is collected {fulfillment === 'PICKUP' ? 'at pickup' : 'on delivery'}.</p><Link href="/dashboard/user/orders" className="btn btn-primary mt-8">View my orders</Link></main>;
  if (!cartItems.length) return <main className="container mx-auto max-w-xl px-4 py-24 text-center"><h1 className="font-display text-4xl">Your bag is empty</h1><Link href="/shop" className="btn btn-primary mt-6">Browse products</Link></main>;
  return <main className="container mx-auto max-w-3xl px-4 py-12 sm:px-6"><p className="eyebrow">Secure checkout</p><h1 className="mt-2 font-display text-4xl">Place your order</h1><p className="mt-3 text-sm text-muted">Orders are checked against current branch inventory before they are accepted.</p>{error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-white p-4 text-sm text-red-700">{error}</p>}<fieldset className="mt-8 rounded-2xl border bg-white p-5"><legend className="px-1 font-semibold">Fulfillment</legend><label className="flex gap-3 py-2 text-sm"><input type="radio" checked={fulfillment === 'PICKUP'} onChange={() => setFulfillment('PICKUP')}/>Pick up from the selected store branch</label><label className="flex gap-3 py-2 text-sm"><input type="radio" checked={fulfillment === 'DELIVERY'} onChange={() => setFulfillment('DELIVERY')}/>Delivery (cash on delivery)</label>{fulfillment === 'DELIVERY' && (addresses.length ? <label className="mt-3 block text-sm font-medium">Delivery address<select value={addressId} onChange={(event) => setAddressId(event.target.value)} className="mt-2 block w-full rounded-xl border p-3">{addresses.map((address) => <option key={address.id} value={address.id}>{address.label || address.recipientName} — {address.line1}, {address.city}</option>)}</select></label> : <p className="mt-3 text-sm text-muted">Add a saved address in <Link className="underline" href="/dashboard/user/addresses">your account</Link> before choosing delivery.</p>)}</fieldset><section className="mt-5 rounded-2xl border bg-white p-5"><h2 className="font-semibold">Order summary</h2><ul className="mt-4 divide-y">{cartItems.map((item) => <li key={item.id} className="flex justify-between gap-4 py-3 text-sm"><span>{item.name} · {item.size} × {item.quantity}</span><span className="font-medium">{formatPrice(item.price * item.quantity)}</span></li>)}</ul><button type="button" disabled={busy || (fulfillment === 'DELIVERY' && !addressId)} onClick={() => void placeOrder()} className="btn btn-primary mt-5 h-12 w-full disabled:opacity-50">{busy ? 'Submitting order…' : 'Place order'}</button><p className="mt-3 text-center text-xs text-muted">{fulfillment === 'DELIVERY' ? 'Cash on delivery' : 'Pay at pickup'} · No online card payment is configured</p></section></main>;
}
