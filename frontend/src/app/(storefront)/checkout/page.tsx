'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, ApiError, errorMessage, type CheckoutQuote, type CustomerAddress } from '@/libs/api';
import { formatPrice } from '@/libs/site';
import { useCart } from '@/providers/CartContext';
import { useRemote } from '@/hook/useRemote';
import { notify } from '@/libs/notify';
import { goToPayment, providerInfo, usePayProviders, type PayProvider } from '@/components/account/PayOnline';
import SearchSelect from '@/components/ui/SearchSelect';

type StoreBranch = { id: string; name: string; address: string | null };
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

const CLOSED = ['CANCELLED', 'REJECTED', 'EXPIRED'];

/** The server creates one order per key, so repeating a lost request returns the order it already made. */
const submitOrder = async (request: string, branchId: string) => {
  const send = (key: string) => api<Placed>('/checkout', 'POST', { ...JSON.parse(request), branchId }, { 'Idempotency-Key': key });
  const key = savedKey(request);
  if (key) {
    const placed = await send(key);
    if (!CLOSED.includes(placed.orderStatus)) return placed;
  }
  return send(newKey(request));
};

const signInAgain = (problem: unknown) => problem instanceof ApiError && problem.status === 401;
const OUT_OF_STOCK = 'Product out of stock from this branch, please try another branch';
const LOGIN = `/login?next=${encodeURIComponent('/checkout')}`;

export default function CheckoutPage() {
  const router = useRouter();
  const { cartItems, clearCart } = useCart();
  const [addresses, setAddresses] = useState<CustomerAddress[] | null>(null);
  const [addressId, setAddressId] = useState('');
  const [fulfillment, setFulfillment] = useState<'PICKUP' | 'DELIVERY'>('PICKUP');
  const providers = usePayProviders();
  const [payWith, setPayWith] = useState<PayProvider | 'CASH'>('CASH');
  const store = useRemote<{ slug: string; branches: StoreBranch[] }>('/storefront');
  const branches = store.data?.branches;
  const [chosenBranchId, setChosenBranchId] = useState('');
  const [result, setResult] = useState<{ request: string; quote: CheckoutQuote | null; error: string } | null>(null);
  const [stocked, setStocked] = useState<{ items: string; names: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [leaving, setLeaving] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [order, setOrder] = useState<Confirmation | null>(null);

  const cartProblem = cartItems.some((item) => !item.variantId)
    ? 'Your bag contains an item that is no longer available. Remove it and add it again from the shop.'
    : '';
  const branchId = branches?.length === 1 ? branches[0].id : chosenBranchId;
  const needsAddress = fulfillment === 'DELIVERY' && !addressId;
  const ready = Boolean(cartItems.length && !cartProblem && (fulfillment === 'DELIVERY' ? !needsAddress : branchId) && !order);
  const request = ready
    ? JSON.stringify({
        fulfillmentType: fulfillment,
        ...(fulfillment === 'DELIVERY' ? { addressId } : { branchId }),
        paymentMethod: payWith !== 'CASH' ? 'ONLINE' : fulfillment === 'DELIVERY' ? 'COD' : 'PAY_AT_PICKUP',
        items: cartItems.map((item) => ({ variantId: item.variantId, quantity: item.quantity })),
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
    if (!request) return;
    let active = true;
    api<CheckoutQuote>('/checkout/quote', 'POST', JSON.parse(request))
      .then((quote) => { if (active) setResult({ request, quote, error: '' }); })
      .catch((problem: unknown) => {
        if (!active) return;
        if (signInAgain(problem)) router.replace(LOGIN);
        else setResult({ request, quote: null, error: errorMessage(problem) });
      });
    return () => { active = false; };
  }, [request, router, attempt]);

  const current = result?.request === request ? result : null;
  const quote = current?.quote ?? null;

  const pickupItems = JSON.stringify(cartItems.map((item) => ({ variantId: item.variantId, quantity: item.quantity })));
  const pickupFailed = fulfillment === 'PICKUP' && (current?.error === OUT_OF_STOCK || quote?.valid === false);
  const storeSlug = store.data?.slug;
  useEffect(() => {
    if (!pickupFailed || !storeSlug) return;
    let active = true;
    api<StoreBranch[]>(`/storefront/${storeSlug}/pickup-branches`, 'POST', { items: JSON.parse(pickupItems) })
      .then((rows) => { if (active) setStocked({ items: pickupItems, names: rows.map((row) => row.name) }); })
      .catch(() => undefined);
    return () => { active = false; };
  }, [pickupFailed, storeSlug, pickupItems]);
  const stockedNames = stocked?.items === pickupItems ? stocked.names : null;

  const placeOrder = async () => {
    if (!quote) return;
    setBusy(true);
    setError('');
    try {
      const placed = await submitOrder(request, quote.branch.id);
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
      setOrder({ ...placed, branchName: quote.branch.name, unpaid: payWith !== 'CASH' });
      clearCart();
    } catch (problem) {
      if (signInAgain(problem)) router.replace(LOGIN);
      else if (problem instanceof ApiError && (problem.status === 409 || problem.message === OUT_OF_STOCK)) {
        notify.error('The stock changed while you were ordering. We checked it again, so please review your order.');
        setResult(null);
        setAttempt((value) => value + 1);
      } else notify.error(errorMessage(problem, 'Could not place the order.'));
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
  const unavailable = quote?.items.filter((item) => !item.available) ?? [];
  const outOfStock = unavailable.length > 0 || current?.error === OUT_OF_STOCK;
  const problem = error || cartProblem || store.error || (outOfStock ? '' : current?.error);
  const canReload = Boolean((current?.error && !outOfStock) || store.error || (error && !addresses));
  const reload = () => {
    setError('');
    setResult(null);
    store.reload();
    setAttempt((value) => value + 1);
  };
  return (
    <main className="container mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <p className="eyebrow">Checkout</p>
      <h1 className="mt-2 font-display text-4xl">Place your order</h1>
      <p className="mt-3 text-sm text-muted">{fulfillment === 'PICKUP' ? 'Choose your branch, and we check its prices and stock.' : 'Choose your address. We send your order from a branch that has everything in stock.'}</p>
      {problem && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-card p-4 text-sm text-red-700">{problem}{canReload && <button type="button" onClick={reload} className="ml-3 font-semibold underline">Try again</button>}</p>}
      <fieldset disabled={busy} className="mt-8 rounded-2xl border border-line bg-card p-5">
        <legend className="px-1 font-semibold">How would you like to get it?</legend>
        <label className="flex gap-3 py-2 text-sm"><input type="radio" name="fulfillment" checked={fulfillment === 'PICKUP'} onChange={() => setFulfillment('PICKUP')} />Pick up from a branch{!providers.length && ' (pay at pickup)'}</label>
        <label className="flex gap-3 py-2 text-sm"><input type="radio" name="fulfillment" checked={fulfillment === 'DELIVERY'} onChange={() => setFulfillment('DELIVERY')} />Delivery{!providers.length && ' (cash on delivery)'}</label>
        {fulfillment === 'DELIVERY' && addresses && (addresses.length ? (
          <label className="mt-3 block text-sm font-medium">Delivery address
            <SearchSelect value={addressId} onChange={setAddressId} placeholder="Choose an address" className="mt-2 w-full rounded-xl border border-line bg-card p-3" options={addresses.map((address) => ({ value: address.id, label: `${address.label || address.recipientName} — ${address.line1}, ${address.city}` }))} />
          </label>
        ) : <p className="mt-3 text-sm text-muted">Add an address in <Link className="underline" href="/dashboard/user/addresses">your account</Link> before choosing delivery.</p>)}
        {fulfillment === 'PICKUP' && <div className="mt-3 text-sm">
          {!branches ? !store.error && <p role="status" className="text-muted">Loading branches…</p> : (
            <label className="block font-medium">Pickup branch
              <SearchSelect required value={branchId} onChange={setChosenBranchId} placeholder="Choose a branch" className="mt-2 w-full rounded-xl border border-line bg-card p-3 font-normal" options={branches.map((item) => ({ value: item.id, label: item.address ? `${item.name} — ${item.address}` : item.name }))} />
              {!branchId && <span className="mt-2 block font-normal text-muted">Choose a branch to continue.</span>}
            </label>
          )}
          {outOfStock && <p role="alert" className="mt-3 text-red-700">{OUT_OF_STOCK}.{unavailable.length > 0 && <span className="block">{unavailable.map((item) => `${item.productName}: ${item.quantityAvailable} left`).join(', ')}</span>}</p>}
          {outOfStock && stockedNames && <p className="mt-2 text-muted">{stockedNames.length ? `Everything in your bag is available at: ${stockedNames.join(', ')}.` : 'No single branch has everything in your bag. Remove a product and order it separately.'}</p>}
        </div>}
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
