'use client';

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Barcode, Minus, Plus, ReceiptText, Search, Trash2 } from 'lucide-react';
import { api, type BusinessOrder, type PosCartValidation, type PosProduct, type PosSummary } from '@/libs/api';
import { ReceiptDialog } from '@/components/portal/Receipt';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { notify } from '@/libs/notify';
import { Empty, Loading } from '@/components/ui/States';

interface CartLine { product: PosProduct; quantity: number }

function amount(value: number | string) {
  const number = Number(value);
  return Number.isFinite(number) ? new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(number) : String(value);
}

export default function PosPage() {
  const { business, membership, selectedBranch } = usePortalAccess();
  const [products, setProducts] = useState<PosProduct[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [summary, setSummary] = useState<PosSummary | null>(null);
  const [search, setSearch] = useState('');
  const [barcode, setBarcode] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<BusinessOrder | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [customer, setCustomer] = useState({ name: '', phone: '' });
  const saleAttempt = useRef<{ fingerprint: string; key: string } | null>(null);

  const loadPos = useCallback(async () => {
    if (!business || !selectedBranch) return;
    setLoading(true);
    setError('');
    try {
      const base = `/businesses/${business.id}/branches/${selectedBranch.id}/pos`;
      const [productRows, today] = await Promise.all([
        api<PosProduct[]>(`${base}/products?page=1&limit=100${search ? `&search=${encodeURIComponent(search)}` : ''}`),
        api<PosSummary>(`${base}/summary`),
      ]);
      setProducts(productRows);
      setSummary(today);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not load point of sale.');
    } finally {
      setLoading(false);
    }
  }, [business, selectedBranch, search]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) void loadPos(); });
    return () => { active = false; };
  }, [loadPos]);

  const cartTotal = useMemo(() => cart.reduce((sum, line) => sum + Number(line.product.price) * line.quantity, 0), [cart]);

  const addProduct = (product: PosProduct) => {
    const existing = cart.find((line) => line.product.variantId === product.variantId);
    if (existing && existing.quantity >= product.quantityAvailable) {
      notify.warning('Cart quantity cannot exceed available branch stock.');
      return;
    }
    if (!existing && product.quantityAvailable < 1) {
      notify.warning('This variant is out of stock at the selected branch.');
      return;
    }
    setCart(existing
      ? cart.map((line) => line.product.variantId === product.variantId ? { ...line, quantity: line.quantity + 1 } : line)
      : [...cart, { product, quantity: 1 }]);
  };

  const changeQuantity = (variantId: string, delta: number) => {
    setCart((current) => current.flatMap((line) => {
      if (line.product.variantId !== variantId) return [line];
      const next = line.quantity + delta;
      if (next < 1) return [];
      if (next > line.product.quantityAvailable) return [line];
      return [{ ...line, quantity: next }];
    }));
  };

  const addBarcode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!business || !selectedBranch || !barcode.trim()) return;
    try {
      const product = await api<PosProduct>(`/businesses/${business.id}/branches/${selectedBranch.id}/pos/barcode/${encodeURIComponent(barcode.trim())}`);
      addProduct(product);
      setBarcode('');
    } catch (problem) {
      notify.error(problem instanceof Error ? problem.message : 'Barcode was not found at this branch.');
    }
  };

  const completeSale = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!business || !selectedBranch || cart.length === 0) return;
    setSubmitting(true);
    try {
      const items = cart.map(({ product, quantity }) => ({ variantId: product.variantId, quantity }));
      const validation = await api<PosCartValidation>(`/businesses/${business.id}/branches/${selectedBranch.id}/pos/cart-validation`, 'POST', { items });
      if (!validation.valid) {
        const unavailable = validation.items.filter((item) => !item.available).map((item) => item.productName).join(', ');
        throw new Error(`Insufficient stock for: ${unavailable || 'one or more items'}. Refresh stock and update the cart.`);
      }
      const fingerprint = JSON.stringify(items.slice().sort((left, right) => left.variantId.localeCompare(right.variantId)));
      if (saleAttempt.current?.fingerprint !== fingerprint) {
        saleAttempt.current = { fingerprint, key: crypto.randomUUID() };
      }
      const order = await api<BusinessOrder>(`/businesses/${business.id}/pos/orders`, 'POST', {
        branchId: selectedBranch.id,
        idempotencyKey: saleAttempt.current.key,
        customerName: customer.name.trim(),
        customerPhone: customer.phone.trim(),
        items,
        paymentMethod: 'CASH',
      });
      setReceipt(order);
      saleAttempt.current = null;
      setCart([]);
      setCustomer({ name: '', phone: '' });
      notify.success(`Sale ${order.orderNumber} completed and recorded as paid in cash.`);
      await loadPos();
    } catch (problem) {
      notify.error(problem instanceof Error ? problem.message : 'Could not complete sale.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!membership) return null;
  if (!selectedBranch) return <section className="mx-auto max-w-3xl rounded-2xl border bg-card p-6"><h1 className="text-xl font-semibold text-[var(--portal-ink)]">Select a branch for POS</h1><p className="mt-2 text-sm text-[var(--portal-muted)]">Choose an active branch from the workspace header before starting a sale.</p></section>;

  return <div className="mx-auto w-full max-w-[1440px]">
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--portal-green)]">Branch operations</p><h1 className="text-3xl font-semibold tracking-tight text-[var(--portal-ink)] sm:text-4xl">Point of sale</h1><p className="mt-2 text-sm leading-6 text-[var(--portal-muted)]">{selectedBranch.name} · cash sales are validated against current available inventory.</p></div><div className="rounded-2xl border bg-card px-4 py-3 text-right"><p className="text-xs font-medium text-[var(--portal-muted)]">Today&apos;s completed sales</p><p className="mt-1 text-xl font-semibold text-[var(--portal-ink)]">{summary?.completedSales ?? '—'} <span className="text-sm font-normal text-[var(--portal-muted)]">· {summary ? amount(summary.grossSales) : '—'}</span></p></div></div>
    {error && <p role="alert" className="mb-4 rounded-xl border bg-card px-4 py-3 text-sm border-red-200 text-red-700">{error}</p>}
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_390px]">
      <section className="min-w-0 rounded-2xl border bg-card shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]"><div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4 sm:px-6"><div><h2 className="font-semibold text-[var(--portal-ink)]">Available products</h2><p className="mt-1 text-xs text-[var(--portal-muted)]">Products available for sale at this branch.</p></div><label className="relative"><span className="sr-only">Search products</span><Search size={15} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--portal-muted)]"/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search products" className="w-52 rounded-xl border py-2 pl-9 pr-3 text-sm"/></label></div><form onSubmit={(event) => void addBarcode(event)} className="flex gap-2 border-b px-5 py-3 sm:px-6"><label className="relative flex-1"><span className="sr-only">Scan or enter barcode</span><Barcode size={16} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--portal-muted)]"/><input autoComplete="off" value={barcode} onChange={(event) => setBarcode(event.target.value)} placeholder="Scan or enter barcode" className="w-full rounded-xl border py-2.5 pl-9 pr-3 text-sm"/></label><button type="submit" className="rounded-xl bg-[var(--portal-solid)] px-4 text-sm font-semibold text-white hover:bg-[var(--portal-solid-hover)]">Add</button></form>
        {loading ? <Loading label="Loading products…" /> : products.length ? <div className="grid gap-3 p-4 sm:grid-cols-2 2xl:grid-cols-3">{products.map((product) => <article key={product.variantId} className="rounded-xl border p-4"><div className="flex justify-between gap-3"><div><h3 className="font-semibold text-[var(--portal-ink)]">{product.productName}</h3><p className="mt-1 text-xs text-[var(--portal-muted)]">{product.variantName} · {product.sku}</p></div><p className="text-sm font-semibold text-[var(--portal-ink)]">{amount(product.price)}</p></div><div className="mt-4 flex items-center justify-between"><span className={`text-xs ${product.quantityAvailable ? 'text-[var(--portal-muted)]' : 'font-semibold text-red-700'}`}>{product.quantityAvailable} available</span><button type="button" disabled={!product.quantityAvailable} onClick={() => addProduct(product)} className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-semibold text-[var(--portal-ink)] hover:bg-[var(--portal-green-soft)] disabled:cursor-not-allowed disabled:opacity-50"><Plus size={14} aria-hidden="true"/>Add</button></div></article>)}</div> : <Empty>No products are currently available for POS at this branch.</Empty>}
      </section>
      <section className="h-fit rounded-2xl border bg-card shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]"><div className="flex items-center justify-between border-b px-5 py-4"><div><h2 className="font-semibold text-[var(--portal-ink)]">Current sale</h2><p className="mt-1 text-xs text-[var(--portal-muted)]">{cart.reduce((sum, line) => sum + line.quantity, 0)} items · cash payment</p></div><ReceiptText size={18} className="text-[var(--portal-green)]" aria-hidden="true"/></div>{cart.length ? <div className="divide-y">{cart.map(({ product, quantity }) => <div key={product.variantId} className="flex items-center gap-3 px-5 py-4"><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-[var(--portal-ink)]">{product.productName}</p><p className="mt-1 text-xs text-[var(--portal-muted)]">{product.variantName} · {amount(Number(product.price) * quantity)}</p></div><div className="flex items-center gap-1"><button type="button" aria-label={`Decrease ${product.productName} quantity`} onClick={() => changeQuantity(product.variantId, -1)} className="rounded-md border p-1.5"><Minus size={13} aria-hidden="true"/></button><span className="w-7 text-center text-sm font-semibold">{quantity}</span><button type="button" aria-label={`Increase ${product.productName} quantity`} onClick={() => changeQuantity(product.variantId, 1)} disabled={quantity >= product.quantityAvailable} className="rounded-md border p-1.5 disabled:opacity-40"><Plus size={13} aria-hidden="true"/></button><button type="button" aria-label={`Remove ${product.productName}`} onClick={() => setCart((current) => current.filter((line) => line.product.variantId !== product.variantId))} className="ml-1 rounded-md p-1.5 text-[var(--portal-muted)] hover:text-red-700"><Trash2 size={14} aria-hidden="true"/></button></div></div>)}</div> : <p className="px-5 py-8 text-center text-sm text-[var(--portal-muted)]">Add an available product to start a sale.</p>}<form onSubmit={(event) => void completeSale(event)} className="border-t px-5 py-4"><div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-1"><label className="block text-xs font-semibold text-[var(--portal-ink)]">Customer name<input required minLength={2} maxLength={100} autoComplete="off" value={customer.name} onChange={(event) => setCustomer((current) => ({ ...current, name: event.target.value }))} className="mt-1.5 w-full rounded-xl border px-3 py-2.5 text-sm font-normal"/></label><label className="block text-xs font-semibold text-[var(--portal-ink)]">Mobile number<input required type="tel" inputMode="tel" maxLength={25} autoComplete="off" placeholder="01712345678" value={customer.phone} onChange={(event) => setCustomer((current) => ({ ...current, phone: event.target.value }))} className="mt-1.5 w-full rounded-xl border px-3 py-2.5 text-sm font-normal"/></label></div><div className="flex items-center justify-between text-sm"><span className="font-medium text-[var(--portal-muted)]">Total</span><span className="text-lg font-semibold text-[var(--portal-ink)]">{amount(cartTotal)}</span></div><button type="submit" disabled={submitting || cart.length === 0} className="mt-4 w-full rounded-xl bg-[var(--portal-solid)] px-4 py-3 text-sm font-semibold text-white hover:bg-[var(--portal-solid-hover)] disabled:cursor-not-allowed disabled:opacity-50">{submitting ? 'Validating and completing…' : 'Complete cash sale'}</button></form></section>
    </div>
    {receipt && <section className="mt-5 rounded-2xl border bg-card p-5 shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-[var(--portal-ink)]">Sale complete · {receipt.orderNumber}</h2><p className="mt-1 text-sm text-[var(--portal-muted)]">{receipt.items.length} lines · total {amount(receipt.grandTotal)} · cash payment</p></div><div className="flex gap-2"><button type="button" onClick={() => setReceiptOpen(true)} className="rounded-xl bg-[var(--portal-solid)] px-3 py-2 text-xs font-semibold text-white">Open receipt</button><button type="button" onClick={() => setReceipt(null)} className="rounded-xl border px-3 py-2 text-xs font-semibold text-[var(--portal-muted)]">Dismiss</button></div></div></section>}
    {receiptOpen && receipt && <ReceiptDialog orderId={receipt.id} orderNumber={receipt.orderNumber} onClose={() => setReceiptOpen(false)} />}
  </div>;
}
