'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Check, ClipboardList, RefreshCw, X } from 'lucide-react';
import { api, type InventoryRecord, type Product, type StockAdjustmentRequest } from '@/libs/api';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { useVariantNames } from '@/hook/useVariantNames';

export default function InventoryPage() {
  const { business, branches, membership, selectedBranch } = usePortalAccess();
  const variantName = useVariantNames(business?.id);
  const [items, setItems] = useState<InventoryRecord[]>([]);
  const [requests, setRequests] = useState<StockAdjustmentRequest[]>([]);
  const [search, setSearch] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [variant, setVariant] = useState<InventoryRecord | null>(null);
  const [delta, setDelta] = useState('');
  const [reason, setReason] = useState('');
  const [rejecting, setRejecting] = useState<StockAdjustmentRequest | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const loadInventory = useCallback(async () => {
    if (!business || !membership) return;
    setLoading(true);
    setError('');
    try {
      const branchId = selectedBranch?.id;
      const inventoryRequest = branchId
        ? api<InventoryRecord[]>(`/businesses/${business.id}/branches/${branchId}/inventory?page=1&limit=100${search ? `&search=${encodeURIComponent(search)}` : ''}${lowStockOnly ? '&lowStockOnly=true' : ''}`)
        : Promise.resolve([]);
      const adjustmentQuery = new URLSearchParams({ page: '1', limit: '100', ...(branchId ? { branchId } : {}) });
      const [inventoryRows, productRows, adjustmentRows] = await Promise.all([
        inventoryRequest,
        branchId && !lowStockOnly
          ? api<Product[]>(`/products/${business.id}?page=1&limit=100${search ? `&search=${encodeURIComponent(search)}` : ''}`)
          : Promise.resolve([]),
        api<StockAdjustmentRequest[]>(`/businesses/${business.id}/stock-adjustment-requests?${adjustmentQuery}`),
      ]);
      const knownVariants = new Set(inventoryRows.map((item) => item.variantId));
      const zeroBalanceItems: InventoryRecord[] = productRows.flatMap((product) => product.variants
        .filter((productVariant) => !knownVariants.has(productVariant.id))
        .map((productVariant) => ({
          id: null,
          branchId: branchId!,
          variantId: productVariant.id,
          quantityOnHand: 0,
          quantityReserved: 0,
          quantityDamaged: 0,
          quantityAvailable: 0,
          lowStockThreshold: null,
          isLowStock: false,
          updatedAt: null,
          product: { id: product.id, name: product.name, sku: product.sku },
          variant: { id: productVariant.id, variantName: productVariant.variantName, barcode: productVariant.barcode },
        })));
      setItems([...inventoryRows, ...zeroBalanceItems].filter((item) => !search || [item.product.name, item.product.sku, item.variant.variantName, item.variant.barcode ?? ''].some((value) => value.toLocaleLowerCase().includes(search.toLocaleLowerCase()))));
      setRequests(adjustmentRows);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not load branch inventory.');
    } finally {
      setLoading(false);
    }
  }, [business, membership, selectedBranch, search, lowStockOnly]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) void loadInventory(); });
    return () => { active = false; };
  }, [loadInventory]);

  const createRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!business || !selectedBranch || !variant || !reason.trim()) return;
    const requestedDelta = Number(delta);
    if (!Number.isInteger(requestedDelta) || requestedDelta === 0) {
      setError('Enter a non-zero whole-number adjustment.');
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await api(`/businesses/${business.id}/stock-adjustment-requests`, 'POST', {
        branchId: selectedBranch.id,
        variantId: variant.variantId,
        requestedDelta,
        reason: reason.trim(),
      });
      setNotice('Adjustment request submitted for review.');
      setVariant(null);
      setDelta('');
      setReason('');
      await loadInventory();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not submit stock adjustment request.');
    } finally {
      setSaving(false);
    }
  };

  const decideRequest = async (request: StockAdjustmentRequest, decision: 'approve' | 'reject', decisionReason?: string) => {
    if (!business) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await api(`/businesses/${business.id}/stock-adjustment-requests/${request.id}/${decision}`, 'POST', decision === 'reject' ? { reason: decisionReason } : undefined);
      setNotice(decision === 'approve' ? 'Stock adjustment approved.' : 'Stock adjustment rejected.');
      setRejecting(null);
      setRejectionReason('');
      await loadInventory();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : `Could not ${decision} stock adjustment.`);
    } finally {
      setSaving(false);
    }
  };

  if (!membership) return null;
  const canDecide = membership.role === 'ADMIN' || membership.role === 'MANAGER';

  return <div className="mx-auto w-full max-w-[1440px]">
    <div className="mb-7"><p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--portal-green)]">Branch operations</p><h1 className="text-3xl font-semibold tracking-tight text-[var(--portal-ink)] sm:text-4xl">Inventory</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--portal-muted)]">Review branch stock and submit controlled quantity adjustments.</p><Link href="/portal/inventory/ledger" className="mt-3 inline-block text-sm font-semibold text-[var(--portal-green)] underline">Open stock ledger</Link></div>
    {(error || notice) && <p role={error ? 'alert' : 'status'} className={`mb-4 rounded-xl border bg-white px-4 py-3 text-sm ${error ? 'border-red-200 text-red-700' : 'text-[var(--portal-ink)]'}`}>{error || notice}</p>}

    {!selectedBranch && membership.role === 'ADMIN' ? <section className="mb-5 rounded-2xl border bg-white p-5 text-sm text-[var(--portal-muted)]">Select a branch from the workspace header to view its inventory. Pending adjustment requests across the business are listed below.</section> : selectedBranch && <section className="mb-6 rounded-2xl border bg-white shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4 sm:px-6"><div><h2 className="font-semibold text-[var(--portal-ink)]">{selectedBranch.name} stock</h2><p className="mt-1 text-xs text-[var(--portal-muted)]">Available quantity excludes reserved and damaged units.</p></div><div className="flex flex-wrap items-center gap-2"><label className="relative"><span className="sr-only">Search branch inventory</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search products or SKU" className="w-56 rounded-xl border bg-white px-3 py-2 text-sm"/></label><label className="flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium text-[var(--portal-text)]"><input type="checkbox" checked={lowStockOnly} onChange={(event) => setLowStockOnly(event.target.checked)} className="accent-[var(--portal-green)]"/>Low stock</label><button type="button" onClick={() => void loadInventory()} disabled={loading} aria-label="Refresh inventory" className="rounded-xl border p-2 text-[var(--portal-muted)] hover:text-[var(--portal-ink)] disabled:opacity-50"><RefreshCw size={16} aria-hidden="true"/></button></div></div>
      {loading ? <p role="status" className="p-6 text-sm text-[var(--portal-muted)]">Loading branch inventory…</p> : items.length ? <div className="overflow-x-auto"><table className="w-full min-w-[820px] text-left text-sm"><thead className="bg-[var(--portal-canvas)] text-xs uppercase tracking-wide text-[var(--portal-muted)]"><tr><th className="px-5 py-3 font-semibold sm:px-6">Product</th><th className="px-5 py-3 font-semibold">Variant</th><th className="px-5 py-3 font-semibold">On hand</th><th className="px-5 py-3 font-semibold">Reserved</th><th className="px-5 py-3 font-semibold">Available</th><th className="px-5 py-3 font-semibold">Threshold</th><th className="px-5 py-3 font-semibold">Action</th></tr></thead><tbody className="divide-y">{items.map((item) => <tr key={item.variantId}><td className="px-5 py-4 sm:px-6"><Link href={`/portal/inventory/variants/${item.variantId}`} className="block font-semibold text-[var(--portal-ink)] hover:underline">{item.product.name}</Link><span className="mt-1 block text-xs text-[var(--portal-muted)]">SKU {item.product.sku}</span></td><td className="px-5 py-4">{item.variant.variantName}</td><td className="px-5 py-4">{item.quantityOnHand}</td><td className="px-5 py-4">{item.quantityReserved}</td><td className="px-5 py-4"><span className="inline-flex items-center gap-1.5">{item.isLowStock && <AlertTriangle size={14} className="text-amber-600" aria-label="Low stock"/>}{item.quantityAvailable}</span></td><td className="px-5 py-4">{item.lowStockThreshold ?? '—'}</td><td className="px-5 py-4"><button type="button" onClick={() => setVariant(item)} className="rounded-lg border px-3 py-2 text-xs font-semibold text-[var(--portal-ink)] hover:bg-[var(--portal-green-soft)]">Request adjustment</button></td></tr>)}</tbody></table></div> : <p className="p-6 text-sm text-[var(--portal-muted)]">No inventory records match this view.</p>}
    </section>}

    <section className="rounded-2xl border bg-white shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]"><div className="flex items-center gap-3 border-b px-5 py-4 sm:px-6"><span className="flex size-9 items-center justify-center rounded-xl bg-[var(--portal-green-soft)] text-[var(--portal-ink)]"><ClipboardList size={17} aria-hidden="true"/></span><div><h2 className="font-semibold text-[var(--portal-ink)]">Stock adjustment requests</h2><p className="mt-1 text-xs text-[var(--portal-muted)]">{canDecide ? 'Review requests for your business or assigned branch.' : 'Requests for your assigned branch.'}</p></div></div>
      {requests.length ? <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-[var(--portal-canvas)] text-xs uppercase tracking-wide text-[var(--portal-muted)]"><tr><th className="px-5 py-3 font-semibold sm:px-6">Branch</th><th className="px-5 py-3 font-semibold">Requested</th><th className="px-5 py-3 font-semibold">Quantity</th><th className="px-5 py-3 font-semibold">Reason</th><th className="px-5 py-3 font-semibold">Status</th><th className="px-5 py-3 font-semibold">Actions</th></tr></thead><tbody className="divide-y">{requests.map((request) => <tr key={request.id}><td className="px-5 py-4 sm:px-6">{branches.find((branch) => branch.id === request.branchId)?.name ?? `Branch ${request.branchId.slice(0, 8)}`}<Link href={`/portal/inventory/variants/${request.variantId}`} className="mt-1 block text-xs font-semibold text-[var(--portal-ink)] hover:underline">{variantName(request.variantId)}</Link></td><td className="px-5 py-4">{new Date(request.createdAt).toLocaleString()}<span className="mt-1 block text-xs text-[var(--portal-muted)]">Member {request.requestedById.slice(0, 8)}</span></td><td className={`px-5 py-4 font-semibold ${request.requestedDelta > 0 ? 'text-emerald-700' : 'text-amber-700'}`}>{request.requestedDelta > 0 ? '+' : ''}{request.requestedDelta}</td><td className="max-w-64 px-5 py-4">{request.reason}{request.decisionReason && <span className="mt-1 block text-xs text-[var(--portal-muted)]">Decision: {request.decisionReason}</span>}</td><td className="px-5 py-4"><span className="rounded-full bg-[var(--portal-canvas)] px-2.5 py-1 text-xs font-semibold">{request.status}</span></td><td className="px-5 py-4">{canDecide && request.status === 'PENDING' ? <div className="flex gap-2"><button type="button" disabled={saving} onClick={() => void decideRequest(request, 'approve')} className="inline-flex items-center gap-1 rounded-lg bg-[var(--portal-ink)] px-2.5 py-2 text-xs font-semibold text-white disabled:opacity-50"><Check size={14} aria-hidden="true"/>Approve</button><button type="button" disabled={saving} onClick={() => { setRejecting(request); setRejectionReason(''); }} className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-semibold text-[var(--portal-ink)] disabled:opacity-50"><X size={14} aria-hidden="true"/>Reject</button></div> : '—'}</td></tr>)}</tbody></table></div> : <p className="p-6 text-sm text-[var(--portal-muted)]">No adjustment requests found.</p>}
    </section>

    {variant && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setVariant(null); }}><form onSubmit={(event) => void createRequest(event)} role="dialog" aria-modal="true" aria-labelledby="adjustment-title" className="w-full max-w-md rounded-2xl border bg-white p-6 shadow-xl"><h2 id="adjustment-title" className="text-lg font-semibold text-[var(--portal-ink)]">Request stock adjustment</h2><p className="mt-1 text-sm text-[var(--portal-muted)]">{variant.product.name} · {variant.variant.variantName} · current on-hand {variant.quantityOnHand}</p><label className="mt-5 block text-xs font-semibold text-[var(--portal-ink)]">Quantity change<input required type="number" step="1" value={delta} onChange={(event) => setDelta(event.target.value)} placeholder="Use a negative number to remove stock" className="mt-1.5 w-full rounded-xl border px-3 py-2.5 text-sm"/></label><label className="mt-4 block text-xs font-semibold text-[var(--portal-ink)]">Reason<textarea required maxLength={1000} rows={3} value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1.5 w-full rounded-xl border px-3 py-2.5 text-sm"/></label><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setVariant(null)} className="rounded-xl border px-4 py-2 text-sm font-semibold text-[var(--portal-muted)]">Cancel</button><button type="submit" disabled={saving} className="rounded-xl bg-[var(--portal-ink)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Submitting…' : 'Submit request'}</button></div></form></div>}
    {rejecting && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setRejecting(null); }}><form onSubmit={(event) => { event.preventDefault(); void decideRequest(rejecting, 'reject', rejectionReason.trim()); }} role="dialog" aria-modal="true" aria-labelledby="reject-title" className="w-full max-w-md rounded-2xl border bg-white p-6 shadow-xl"><h2 id="reject-title" className="text-lg font-semibold text-[var(--portal-ink)]">Reject adjustment request</h2><p className="mt-1 text-sm text-[var(--portal-muted)]">A reason is required and will be saved with the decision.</p><label className="mt-5 block text-xs font-semibold text-[var(--portal-ink)]">Decision reason<textarea required maxLength={1000} rows={3} value={rejectionReason} onChange={(event) => setRejectionReason(event.target.value)} className="mt-1.5 w-full rounded-xl border px-3 py-2.5 text-sm"/></label><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setRejecting(null)} className="rounded-xl border px-4 py-2 text-sm font-semibold text-[var(--portal-muted)]">Cancel</button><button type="submit" disabled={saving} className="rounded-xl bg-[var(--portal-ink)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Reject request'}</button></div></form></div>}
  </div>;
}
