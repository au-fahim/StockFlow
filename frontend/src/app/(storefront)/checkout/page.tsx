'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { api, ApiError, errorMessage, type CheckoutQuote, type CustomerAddress } from '@/libs/api';
import { formatPrice } from '@/libs/site';
import { useCart } from '@/providers/CartContext';
import { notify } from '@/libs/notify';
import { goToPayment, providerInfo, usePayProviders, type PayProvider } from '@/components/account/PayOnline';
import SearchSelect from '@/components/ui/SearchSelect';

type PickupBranch = { id: string; name: string; address: string | null };
type Placed = { id: string; orderNumber: string; orderStatus: string };
type Confirmation = Placed & { branchName: string; unpaid: boolean };
type Attempt = { fingerprint: string; key: string; at: number };
const ATTEMPT_KEY = 'stockflow-checkout-attempt';
const ATTEMPT_MS = 30 * 60_000;

/** A retry of the same order must reuse its key, or the customer could be given two orders. */
const savedKey = (fingerprint: string) => {
  const saved = JSON.parse(sessionStorage.getItem(ATTEMPT_KEY) ?? 'null') as Attempt | null;
  return saved?.fingerprint === fingerprint && Date.now() - saved.at < ATTEMPT_MS ? saved.key : null;
};
const newKey = (fingerprint: string) => {
  const key = crypto.randomUUID();
  sessionStorage.setItem(ATTEMPT_KEY, JSON.stringify({ fingerprint, key, at: Date.now() } satisfies Attempt));
  return key;
};

const syncCart = async (items: unknown[]) => {
  await api('/cart', 'DELETE');
  for (const item of items) await api('/cart/items', 'POST', item);
};

/** Finds the order of an earlier attempt whose answer was lost. With an empty cart the API can only return it, never create one. */
const earlierOrder = async (body: unknown, key: string) => {
  await api('/cart', 'DELETE');
  try {
    return await api<Placed>('/checkout', 'POST', body, { 'Idempotency-Key': key });
  } catch (problem) {
    // 400: the empty cart was refused, so no order exists. 409: the key belongs to another account.
    if (problem instanceof ApiError && problem.status === 400) return 'NONE';
    if (problem instanceof ApiError && problem.status === 409) return 'FOREIGN_KEY';
    throw problem;
  }
};

const submitOrder = async (request: string) => {
  const { items, body } = JSON.parse(request);
  let key = savedKey(request);
  if (key) {
    const earlier = await earlierOrder(body, key);
    if (typeof earlier === 'object' && !['CANCELLED', 'REJECTED', 'EXPIRED'].includes(earlier.orderStatus)) return earlier;
    if (earlier !== 'NONE') key = null;
  }
  key ??= newKey(request);
  await syncCart(items);
  return api<Placed>('/checkout', 'POST', body, { 'Idempotency-Key': key });
};

const signInAgain = (problem: unknown) => problem instanceof ApiError && problem.status === 401;
const LOGIN = `/login?next=${encodeURIComponent('/checkout')}`;

export default function CheckoutPage() {
  const router = useRouter();
  const { cartItems, clearCart } = useCart();
  const [addresses, setAddresses] = useState<CustomerAddress[] | null>(null);
  const [addressId, setAddressId] = useState('');
  const [fulfillment, setFulfillment] = useState<'PICKUP' | 'DELIVERY'>('PICKUP');
  const providers = usePayProviders();
  const [payWith, setPayWith] = useState<PayProvider | 'CASH'>('CASH');
  const [pickup, setPickup] = useState<{ items: string; branches: PickupBranch[]; error: string } | null>(null);
  const [chosenBranchId, setChosenBranchId] = useState('');
  const [result, setResult] = useState<{ request: string; quote: CheckoutQuote | null; error: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [leaving, setLeaving] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [order, setOrder] = useState<Confirmation | null>(null);
  // Cart writes run one after another; overlapping ones would add quantities twice.
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const cartBranchId = cartItems[0]?.branchId;
  const cartProblem = cartItems.some((item) => !item.variantId || !item.branchId)
    ? 'Your bag contains an item that is no longer available. Remove it and add it again from the shop.'
    : fulfillment === 'DELIVERY' && cartItems.some((item) => item.branchId !== cartBranchId)
      ? 'All items must come from one branch for delivery. Clear your bag and shop from a single branch.'
      : '';
  const pickupItems = cartItems.length && !cartProblem ? JSON.stringify(cartItems.map((item) => ({ variantId: item.variantId, quantity: item.quantity }))) : '';
  const pickupReady = pickup?.items === pickupItems ? pickup : null;
  const pickupBranch = pickupReady?.branches.length === 1 ? pickupReady.branches[0] : pickupReady?.branches.find((item) => item.id === chosenBranchId);
  const branchId = fulfillment === 'PICKUP' ? pickupBranch?.id : cartBranchId;
  const needsAddress = fulfillment === 'DELIVERY' && !addressId;
  const ready = Boolean(addresses && cartItems.length && !cartProblem && branchId && !needsAddress && !order);
  const request = ready
    ? JSON.stringify({
        items: cartItems.map((item) => ({ branchId, variantId: item.variantId, quantity: item.quantity })),
        body: { fulfillmentType: fulfillment, branchId, ...(fulfillment === 'DELIVERY' ? { addressId } : {}), paymentMethod: payWith !== 'CASH' ? 'ONLINE' : fulfillment === 'DELIVERY' ? 'COD' : 'PAY_AT_PICKUP' },
      })
    : '';

  useEffect(() => {
    let active = true;
    api<CustomerAddress[]>('/me/addresses')
      .then((rows) => {
        if (!active) return;
        setAddresses(rows);
        setAddressId(rows.find((row) => row.isDefault)?.id ?? rows[0]?.id ?? '');
      })
      .catch((problem: unknown) => {
        if (!active) return;
        if (signInAgain(problem)) router.replace(LOGIN);
        else setError(errorMessage(problem, 'Could not load your account.'));
      });
    return () => { active = false; };
  }, [router, attempt]);

  useEffect(() => {
    if (!pickupItems || order) return;
    let active = true;
    api<{ slug: string }>('/storefront')
      .then((store) => api<PickupBranch[]>(`/storefront/${store.slug}/pickup-branches`, 'POST', { items: JSON.parse(pickupItems) }))
      .then((branches) => { if (active) setPickup({ items: pickupItems, branches, error: '' }); })
      .catch((problem: unknown) => { if (active) setPickup({ items: pickupItems, branches: [], error: errorMessage(problem, 'Could not check the pickup branches.') }); });
    return () => { active = false; };
  }, [pickupItems, order, attempt]);

  useEffect(() => {
    if (!request) return;
    let active = true;
    queue.current = queue.current.then(async () => {
      if (!active) return;
      try {
        const { items, body } = JSON.parse(request);
        await syncCart(items);
        const quote = await api<CheckoutQuote>('/checkout/quote', 'POST', body);
        if (active) setResult({ request, quote, error: '' });
      } catch (problem) {
        if (!active) return;
        if (signInAgain(problem)) router.replace(LOGIN);
        else setResult({ request, quote: null, error: errorMessage(problem) });
      }
    });
    return () => { active = false; };
  }, [request, router, attempt]);

  const current = result?.request === request ? result : null;
  const quote = current?.quote ?? null;

  const placeOrder = async () => {
    setBusy(true);
    setError('');
    try {
      const submission = queue.current.then(() => submitOrder(request));
      queue.current = submission.catch(() => undefined);
      const placed = await submission;
      sessionStorage.removeItem(ATTEMPT_KEY);
      if (payWith !== 'CASH') {
        const opened = await goToPayment(placed.id, payWith).then(() => true, (problem: unknown) => {
          notify.error(errorMessage(problem, 'Could not open the payment page.'));
          return false;
        });
        clearCart();
        if (opened) {
          setLeaving(true);
          return;
        }
      }
      setOrder({ ...placed, branchName: quote?.branch.name ?? 'the branch', unpaid: payWith !== 'CASH' });
      clearCart();
    } catch (problem) {
      if (signInAgain(problem)) router.replace(LOGIN);
      else notify.error(errorMessage(problem, 'Could not place the order.'));
    } finally {
      setBusy(false);
    }
  };

  if (leaving) return <main role="status" className="container mx-auto max-w-xl px-4 py-24 text-center text-muted">Opening the payment page…</main>;
  if (order) {
    return (
      <main className="container mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="font-display text-4xl">Order placed</h1>
        <p className="mt-4 text-muted">Order number <strong className="text-ink">{order.orderNumber}</strong></p>
        <p className="mt-2 text-sm text-muted">{order.unpaid ? 'This order is not paid yet. Open it to pay within about 30 minutes, or it will close.' : <>The branch will confirm your order. You pay {fulfillment === 'PICKUP' ? `when you pick it up at ${order.branchName}` : 'on delivery'}.</>}</p>
        <Link href={`/dashboard/user/orders/${order.id}`} className="btn btn-primary mt-8">{order.unpaid ? 'Pay for this order' : 'View this order'}</Link>
      </main>
    );
  }
  if (!cartItems.length) {
    return (
      <main className="container mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="font-display text-4xl">Your bag is empty</h1>
        <Link href="/shop" className="btn btn-primary mt-6">Browse products</Link>
      </main>
    );
  }
  const pickupError = fulfillment === 'PICKUP' ? pickupReady?.error : '';
  const problem = error || cartProblem || pickupError || current?.error;
  const canReload = Boolean(current?.error || pickupError || (error && !addresses));
  const reload = () => {
    setError('');
    setResult(null);
    setPickup(null);
    setAttempt((value) => value + 1);
  };
  const unavailable = quote?.items.filter((item) => !item.available) ?? [];
  return (
    <main className="container mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <p className="eyebrow">Checkout</p>
      <h1 className="mt-2 font-display text-4xl">Place your order</h1>
      <p className="mt-3 text-sm text-muted">Prices and stock are checked with the branch before you order.</p>
      {problem && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-card p-4 text-sm text-red-700">{problem}{canReload && <button type="button" onClick={reload} className="ml-3 font-semibold underline">Try again</button>}</p>}
      <fieldset disabled={busy} className="mt-8 rounded-2xl border border-line bg-card p-5">
        <legend className="px-1 font-semibold">How would you like to get it?</legend>
        <label className="flex gap-3 py-2 text-sm"><input type="radio" name="fulfillment" checked={fulfillment === 'PICKUP'} onChange={() => setFulfillment('PICKUP')} />Pick up from a branch{!providers.length && ' (pay at pickup)'}</label>
        {fulfillment === 'PICKUP' && !cartProblem && !pickupError && (
          <div className="mb-3 ml-6 text-sm">
            {!pickupReady ? <p role="status" className="text-muted">Checking which branches have your items…</p>
              : !pickupReady.branches.length ? <p role="alert" className="text-red-700">No branch has everything in your bag right now. <Link href="/cart" className="underline">Change your bag</Link></p>
              : pickupReady.branches.length === 1 ? <p className="text-muted">Pickup at <strong className="text-ink">{pickupReady.branches[0].name}</strong>{pickupReady.branches[0].address && `, ${pickupReady.branches[0].address}`}</p>
              : (
                <label className="block font-medium">Pickup branch
                  <SearchSelect required value={chosenBranchId} onChange={setChosenBranchId} placeholder="Choose a branch" className="mt-2 w-full rounded-xl border border-line bg-card p-3 font-normal" options={pickupReady.branches.map((item) => ({ value: item.id, label: item.address ? `${item.name} — ${item.address}` : item.name }))} />
                  {!pickupBranch && <span className="mt-2 block font-normal text-muted">Choose a branch to continue. These branches have all your items in stock.</span>}
                </label>
              )}
          </div>
        )}
        <label className="flex gap-3 py-2 text-sm"><input type="radio" name="fulfillment" checked={fulfillment === 'DELIVERY'} onChange={() => setFulfillment('DELIVERY')} />Delivery{!providers.length && ' (cash on delivery)'}</label>
        {fulfillment === 'DELIVERY' && addresses && (addresses.length ? (
          <label className="mt-3 block text-sm font-medium">Delivery address
            <SearchSelect value={addressId} onChange={setAddressId} placeholder="Choose an address" className="mt-2 w-full rounded-xl border border-line bg-card p-3" options={addresses.map((address) => ({ value: address.id, label: `${address.label || address.recipientName} — ${address.line1}, ${address.city}` }))} />
          </label>
        ) : <p className="mt-3 text-sm text-muted">Add an address in <Link className="underline" href="/dashboard/user/addresses">your account</Link> before choosing delivery.</p>)}
      </fieldset>
      {providers.length > 0 && (
        <fieldset disabled={busy} className="mt-5 rounded-2xl border border-line bg-card p-5">
          <legend className="px-1 font-semibold">How would you like to pay?</legend>
          {(['CASH', ...providers] as const).map((option) => (
            <label key={option} className="flex gap-3 py-2 text-sm">
              <input type="radio" name="payment" checked={payWith === option} onChange={() => setPayWith(option)} />
              <span>{option === 'CASH' ? (fulfillment === 'PICKUP' ? 'Pay at pickup' : 'Cash on delivery') : <>{providerInfo[option].label}<span className="block text-muted">{providerInfo[option].note}</span></>}</span>
            </label>
          ))}
        </fieldset>
      )}
      <section className="mt-5 rounded-2xl border border-line bg-card p-5">
        <h2 className="font-semibold">Order summary</h2>
        <ul className="mt-4 divide-y divide-line">
          {(quote?.items.map((item) => ({ key: item.variantId, name: `${item.productName} · ${item.variantName}`, quantity: item.quantity, total: Number(item.lineTotal) }))
            ?? cartItems.map((item) => ({ key: item.id, name: `${item.name} · ${item.size}`, quantity: item.quantity, total: item.price * item.quantity }))
          ).map((item) => <li key={item.key} className="flex justify-between gap-4 py-3 text-sm"><span>{item.name} × {item.quantity}</span><span className="font-medium">{formatPrice(item.total)}</span></li>)}
        </ul>
        {unavailable.length > 0 && <p role="alert" className="mt-3 text-sm text-red-700">Not enough stock: {unavailable.map((item) => `${item.productName} (${item.quantityAvailable} left)`).join(', ')}. <Link href="/cart" className="underline">Change your bag</Link></p>}
        {quote ? (
          <dl className="mt-3 space-y-2 border-t border-line pt-4 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{formatPrice(Number(quote.subtotal))}</dd></div>
            {Number(quote.discountTotal) > 0 && <div className="flex justify-between"><dt className="text-muted">Discount</dt><dd>−{formatPrice(Number(quote.discountTotal))}</dd></div>}
            {fulfillment === 'DELIVERY' && <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd>{Number(quote.deliveryCharge) ? formatPrice(Number(quote.deliveryCharge)) : 'Free'}</dd></div>}
            <div className="flex justify-between text-lg font-semibold"><dt>Total</dt><dd>{formatPrice(Number(quote.grandTotal))}</dd></div>
          </dl>
        ) : ready && !current && <p role="status" className="mt-3 text-sm text-muted">Checking prices and stock…</p>}
        <button type="button" disabled={busy || !quote?.valid} onClick={() => void placeOrder()} className="btn btn-primary mt-5 h-12 w-full disabled:opacity-50">{busy ? 'Placing order…' : payWith === 'CASH' ? 'Place order' : 'Place order and pay'}</button>
      </section>
    </main>
  );
}
