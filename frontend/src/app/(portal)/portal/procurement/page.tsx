'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Check, ClipboardCheck, Plus, Truck, X } from 'lucide-react';
import { api, type GoodsReceipt, type Product, type PurchaseOrder, type Supplier } from '@/libs/api';
import { usePortalAccess } from '@/components/portal/PortalAccess';

export default function ProcurementPage() {
  const { business, branches, membership, selectedBranch } = usePortalAccess();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [receipts, setReceipts] = useState<GoodsReceipt[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [supplierEmail, setSupplierEmail] = useState('');
  const [supplierPhone, setSupplierPhone] = useState('');
  const [supplierContact, setSupplierContact] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [destinationBranchId, setDestinationBranchId] = useState('');
  const [variantId, setVariantId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unitCost, setUnitCost] = useState('');
  const [notes, setNotes] = useState('');
  const [receiptDraft, setReceiptDraft] = useState<GoodsReceipt | null>(null);
  const [receiptValues, setReceiptValues] = useState<Record<string, { received: string; damaged: string; reason: string }>>({});
  const [discrepancyTarget, setDiscrepancyTarget] = useState<GoodsReceipt | null>(null);
  const [discrepancyReason, setDiscrepancyReason] = useState('');

  const loadProcurement = useCallback(async () => {
    if (!business || !membership) return;
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: '1', limit: '100' });
      if (selectedBranch) params.set('branchId', selectedBranch.id);
      const [orders, receiptRows, supplierRows, productRows] = await Promise.all([
        api<PurchaseOrder[]>(`/businesses/${business.id}/purchase-orders?${params}`),
        api<GoodsReceipt[]>(`/businesses/${business.id}/goods-receipts?${params}`),
        membership.role === 'ADMIN' ? api<Supplier[]>(`/businesses/${business.id}/suppliers?page=1&limit=100`) : Promise.resolve([]),
        membership.role === 'ADMIN' ? api<Product[]>(`/products/${business.id}?page=1&limit=100&status=PUBLISHED`) : Promise.resolve([]),
      ]);
      setPurchaseOrders(orders);
      setReceipts(receiptRows);
      setSuppliers(supplierRows);
      setProducts(productRows);
      setSupplierId((current) => current || supplierRows.find((supplier) => supplier.status === 'ACTIVE')?.id || '');
      setDestinationBranchId((current) => current || selectedBranch?.id || branches[0]?.id || '');
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not load procurement records.');
    } finally {
      setLoading(false);
    }
  }, [business, membership, selectedBranch, branches]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) void loadProcurement(); });
    return () => { active = false; };
  }, [loadProcurement]);

  const createSupplier = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!business || !supplierName.trim()) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const created = await api<Supplier>(`/businesses/${business.id}/suppliers`, 'POST', {
        name: supplierName.trim(),
        ...(supplierContact.trim() ? { contactName: supplierContact.trim() } : {}),
        ...(supplierEmail.trim() ? { email: supplierEmail.trim() } : {}),
        ...(supplierPhone.trim() ? { phone: supplierPhone.trim() } : {}),
      });
      setSupplierName('');
      setSupplierContact('');
      setSupplierEmail('');
      setSupplierPhone('');
      setSupplierId(created.id);
      setNotice('Supplier created.');
      await loadProcurement();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not create supplier.');
    } finally {
      setSaving(false);
    }
  };

  const createPurchaseOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!business || !supplierId || !destinationBranchId || !variantId) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await api(`/businesses/${business.id}/purchase-orders`, 'POST', {
        supplierId,
        destinationBranchId,
        notes: notes.trim() || null,
        items: [{ variantId, quantity: Number(quantity), unitCost: Number(unitCost) }],
      });
      setNotes('');
      setQuantity('1');
      setUnitCost('');
      setNotice('Purchase order saved as a draft.');
      await loadProcurement();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not create purchase order.');
    } finally {
      setSaving(false);
    }
  };

  const mutate = async (path: string, message: string) => {
    if (!business) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await api(`/businesses/${business.id}/${path}`, 'POST');
      setNotice(message);
      await loadProcurement();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not complete procurement action.');
    } finally {
      setSaving(false);
    }
  };

  const createReceipt = async (order: PurchaseOrder) => {
    if (!business) return;
    setSaving(true);
    setError('');
    try {
      const receipt = await api<GoodsReceipt>(`/businesses/${business.id}/goods-receipts`, 'POST', { purchaseOrderId: order.id });
      setReceiptDraft(receipt);
      setReceiptValues(Object.fromEntries(receipt.items.map((item) => [item.id, { received: String(item.expectedQty), damaged: '0', reason: '' }])));
      await loadProcurement();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not create goods receipt.');
    } finally {
      setSaving(false);
    }
  };

  const submitReceipt = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!business || !receiptDraft) return;
    const items = receiptDraft.items.map((item) => {
      const value = receiptValues[item.id] ?? { received: '0', damaged: '0', reason: '' };
      const receivedQty = Number(value.received);
      const damagedQty = Number(value.damaged);
      return { itemId: item.id, receivedQty, damagedQty, acceptedQty: receivedQty - damagedQty, ...(value.reason.trim() ? { reason: value.reason.trim() } : {}) };
    });
    if (items.some((item) => !Number.isInteger(item.receivedQty) || !Number.isInteger(item.damagedQty) || item.receivedQty < 0 || item.damagedQty < 0 || item.damagedQty > item.receivedQty || item.acceptedQty > receiptDraft.items.find((source) => source.id === item.itemId)!.expectedQty) || !items.some((item) => item.receivedQty > 0)) {
      setError('Check received and damaged quantities. At least one received quantity must be greater than zero.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await api(`/businesses/${business.id}/goods-receipts/${receiptDraft.id}/submit`, 'POST', { items });
      setNotice('Goods receipt submitted for approval.');
      setReceiptDraft(null);
      await loadProcurement();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not submit goods receipt.');
    } finally {
      setSaving(false);
    }
  };

  const reportDiscrepancy = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!business || !discrepancyTarget || !discrepancyReason.trim()) return;
    setSaving(true);
    setError('');
    try {
      await api(`/businesses/${business.id}/goods-receipts/${discrepancyTarget.id}/report-discrepancy`, 'POST', { reason: discrepancyReason.trim() });
      setNotice('Goods receipt discrepancy recorded.');
      setDiscrepancyTarget(null);
      setDiscrepancyReason('');
      await loadProcurement();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not report discrepancy.');
    } finally {
      setSaving(false);
    }
  };

  if (!membership) return null;
  const isAdmin = membership.role === 'ADMIN';
  const canApproveReceipt = membership.role === 'ADMIN' || membership.role === 'MANAGER';
  const activeSuppliers = suppliers.filter((supplier) => supplier.status === 'ACTIVE');
  const variants = products.flatMap((product) => product.variants.filter((variant) => variant.status === 'ACTIVE').map((variant) => ({ id: variant.id, name: `${product.name} · ${variant.variantName} · ${product.sku}` })));

  return <div className="mx-auto w-full max-w-[1440px]">
    <div className="mb-7"><p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--portal-green)]">Branch operations</p><h1 className="text-3xl font-semibold tracking-tight text-[var(--portal-ink)] sm:text-4xl">Procurement</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--portal-muted)]">Manage purchase orders and verify incoming goods before inventory is updated.</p></div>
    {(error || notice) && <p role={error ? 'alert' : 'status'} className={`mb-4 rounded-xl border bg-white px-4 py-3 text-sm ${error ? 'border-red-200 text-red-700' : 'text-[var(--portal-ink)]'}`}>{error || notice}</p>}

    {isAdmin && <div className="mb-5 grid gap-5 xl:grid-cols-2">
      <section className="rounded-2xl border bg-white p-5 shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]"><div className="mb-4 flex items-center gap-3"><span className="flex size-9 items-center justify-center rounded-xl bg-[var(--portal-green-soft)] text-[var(--portal-ink)]"><Truck size={17} aria-hidden="true"/></span><div><h2 className="font-semibold text-[var(--portal-ink)]">Suppliers</h2><p className="mt-1 text-xs text-[var(--portal-muted)]">Supplier records are Admin-managed.</p></div></div><form onSubmit={(event) => void createSupplier(event)} className="grid gap-3 sm:grid-cols-2"><Field label="Supplier name"><input required maxLength={200} value={supplierName} onChange={(event) => setSupplierName(event.target.value)} className={inputClass}/></Field><Field label="Contact name"><input maxLength={200} value={supplierContact} onChange={(event) => setSupplierContact(event.target.value)} className={inputClass}/></Field><Field label="Email"><input type="email" maxLength={320} value={supplierEmail} onChange={(event) => setSupplierEmail(event.target.value)} className={inputClass}/></Field><Field label="Phone"><input maxLength={40} value={supplierPhone} onChange={(event) => setSupplierPhone(event.target.value)} className={inputClass}/></Field><button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--portal-ink)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--portal-green)] disabled:opacity-50"><Plus size={15} aria-hidden="true"/>Add supplier</button></form><div className="mt-4 divide-y rounded-xl border">{suppliers.length ? suppliers.map((supplier) => <div key={supplier.id} className="flex items-center justify-between gap-3 px-3 py-2.5"><div><Link href={`/portal/procurement/suppliers/${supplier.id}`} className="text-sm font-semibold text-[var(--portal-ink)] hover:underline">{supplier.name}</Link><p className="mt-0.5 text-xs text-[var(--portal-muted)]">{supplier.email ?? supplier.phone ?? 'No contact details'} · {supplier.status}</p></div>{supplier.status === 'ACTIVE' && <button type="button" disabled={saving} onClick={() => { if (window.confirm(`Deactivate supplier “${supplier.name}”?`)) void mutate(`suppliers/${supplier.id}/deactivate`, 'Supplier deactivated.'); }} className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold text-[var(--portal-muted)]">Deactivate</button>}</div>) : <p className="p-3 text-xs text-[var(--portal-muted)]">No suppliers have been added.</p>}</div></section>
      <form onSubmit={(event) => void createPurchaseOrder(event)} className="rounded-2xl border bg-white p-5 shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]"><h2 className="font-semibold text-[var(--portal-ink)]">Create purchase order</h2><p className="mb-4 mt-1 text-xs text-[var(--portal-muted)]">New purchase orders begin as drafts.</p><div className="grid gap-3 sm:grid-cols-2"><Field label="Supplier"><select required value={supplierId} onChange={(event) => setSupplierId(event.target.value)} className={inputClass}><option value="">Select supplier</option>{activeSuppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}</select></Field><Field label="Destination branch"><select required value={destinationBranchId} onChange={(event) => setDestinationBranchId(event.target.value)} className={inputClass}><option value="">Select branch</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></Field><Field label="Product variant"><select required value={variantId} onChange={(event) => setVariantId(event.target.value)} className={inputClass}><option value="">Select variant</option>{variants.map((variant) => <option key={variant.id} value={variant.id}>{variant.name}</option>)}</select></Field><Field label="Quantity"><input required type="number" min="1" step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} className={inputClass}/></Field><Field label="Unit cost"><input required type="number" min="0" step="0.01" value={unitCost} onChange={(event) => setUnitCost(event.target.value)} className={inputClass}/></Field><Field label="Notes"><input maxLength={2000} value={notes} onChange={(event) => setNotes(event.target.value)} className={inputClass}/></Field></div><button type="submit" disabled={saving || !activeSuppliers.length || !variants.length} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--portal-ink)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--portal-green)] disabled:opacity-50"><Plus size={15} aria-hidden="true"/>Save purchase order draft</button>{!activeSuppliers.length && <p className="mt-2 text-xs text-[var(--portal-muted)]">Add an active supplier before creating purchase orders.</p>}</form>
    </div>}

    <section className="mb-5 rounded-2xl border bg-white shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]"><div className="flex items-center gap-3 border-b px-5 py-4 sm:px-6"><span className="flex size-9 items-center justify-center rounded-xl bg-[var(--portal-green-soft)] text-[var(--portal-ink)]"><ClipboardCheck size={17} aria-hidden="true"/></span><div><h2 className="font-semibold text-[var(--portal-ink)]">Purchase orders</h2><p className="mt-1 text-xs text-[var(--portal-muted)]">{selectedBranch?.name ?? (isAdmin ? 'All branches' : 'Assigned branches')}</p></div></div>{loading ? <p role="status" className="p-5 text-sm text-[var(--portal-muted)]">Loading purchase orders…</p> : purchaseOrders.length ? <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead className="bg-[var(--portal-canvas)] text-xs uppercase tracking-wide text-[var(--portal-muted)]"><tr><th className="px-5 py-3 font-semibold sm:px-6">Supplier / Branch</th><th className="px-5 py-3 font-semibold">Items</th><th className="px-5 py-3 font-semibold">Estimated total</th><th className="px-5 py-3 font-semibold">Status</th><th className="px-5 py-3 font-semibold">Actions</th></tr></thead><tbody className="divide-y">{purchaseOrders.map((order) => { const total = order.items.reduce((sum, item) => sum + Number(item.unitCost) * item.quantity, 0); const hasOpenReceipt = order.goodsReceipts.some((receipt) => ['DRAFT', 'SUBMITTED', 'DISCREPANCY'].includes(receipt.status)); const canReceive = ['APPROVED', 'PARTIALLY_RECEIVED'].includes(order.status) && !hasOpenReceipt; return <tr key={order.id}><td className="px-5 py-4 sm:px-6"><Link href={`/portal/procurement/orders/${order.id}`} className="block font-semibold text-[var(--portal-ink)] hover:underline">{order.supplier.name}</Link><span className="mt-1 block text-xs text-[var(--portal-muted)]">{order.destinationBranch.name} · {new Date(order.createdAt).toLocaleDateString()}</span></td><td className="max-w-64 px-5 py-4">{order.items.map((item) => `${item.quantity} × ${item.variant.product.name} ${item.variant.variantName}`).join(', ')}</td><td className="px-5 py-4">{total.toFixed(2)}</td><td className="px-5 py-4"><span className="rounded-full bg-[var(--portal-canvas)] px-2.5 py-1 text-xs font-semibold">{order.status.replaceAll('_', ' ')}</span></td><td className="px-5 py-4"><div className="flex flex-wrap gap-1.5">{isAdmin && order.status === 'DRAFT' && <><button type="button" disabled={saving} onClick={() => void mutate(`purchase-orders/${order.id}/approve`, 'Purchase order approved.')} className={actionClass}><Check size={13} aria-hidden="true"/>Approve</button><button type="button" disabled={saving || order.goodsReceipts.length > 0} onClick={() => void mutate(`purchase-orders/${order.id}/cancel`, 'Purchase order cancelled.')} className={actionClass}><X size={13} aria-hidden="true"/>Cancel</button></>}{isAdmin && order.status === 'APPROVED' && order.goodsReceipts.length === 0 && <button type="button" disabled={saving} onClick={() => void mutate(`purchase-orders/${order.id}/cancel`, 'Purchase order cancelled.')} className={actionClass}><X size={13} aria-hidden="true"/>Cancel</button>}{canReceive && <button type="button" disabled={saving} onClick={() => void createReceipt(order)} className={actionClass}><Plus size={13} aria-hidden="true"/>Start receipt</button>}</div></td></tr>; })}</tbody></table></div> : <p className="p-5 text-sm text-[var(--portal-muted)]">No purchase orders found.</p>}</section>

    <section className="rounded-2xl border bg-white shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]"><div className="border-b px-5 py-4 sm:px-6"><h2 className="font-semibold text-[var(--portal-ink)]">Goods receipts</h2><p className="mt-1 text-xs text-[var(--portal-muted)]">Receiving quantities are added to inventory after a Manager or Admin approves the receipt.</p></div>{loading ? <p className="p-5 text-sm text-[var(--portal-muted)]">Loading goods receipts…</p> : receipts.length ? <div className="overflow-x-auto"><table className="w-full min-w-[820px] text-left text-sm"><thead className="bg-[var(--portal-canvas)] text-xs uppercase tracking-wide text-[var(--portal-muted)]"><tr><th className="px-5 py-3 font-semibold sm:px-6">Branch / PO</th><th className="px-5 py-3 font-semibold">Receipt items</th><th className="px-5 py-3 font-semibold">Status</th><th className="px-5 py-3 font-semibold">Discrepancy</th><th className="px-5 py-3 font-semibold">Actions</th></tr></thead><tbody className="divide-y">{receipts.map((receipt) => <tr key={receipt.id}><td className="px-5 py-4 sm:px-6"><Link href={`/portal/procurement/receipts/${receipt.id}`} className="block font-semibold text-[var(--portal-ink)] hover:underline">{receipt.branch.name}</Link><span className="mt-1 block text-xs text-[var(--portal-muted)]">PO {receipt.purchaseOrderId.slice(0, 8)} · {new Date(receipt.createdAt).toLocaleDateString()}</span></td><td className="max-w-64 px-5 py-4">{receipt.items.map((item) => `${item.variant.product.name}: ${item.receivedQty}/${item.expectedQty} received`).join(', ')}</td><td className="px-5 py-4"><span className="rounded-full bg-[var(--portal-canvas)] px-2.5 py-1 text-xs font-semibold">{receipt.status}</span></td><td className="max-w-52 px-5 py-4 text-xs">{receipt.discrepancyReason ?? '—'}</td><td className="px-5 py-4"><div className="flex flex-wrap gap-1.5">{receipt.status === 'DRAFT' && <button type="button" disabled={saving} onClick={() => { setReceiptDraft(receipt); setReceiptValues(Object.fromEntries(receipt.items.map((item) => [item.id, { received: String(item.expectedQty), damaged: '0', reason: '' }]))); }} className={actionClass}>Enter quantities</button>}{canApproveReceipt && ['SUBMITTED', 'DISCREPANCY'].includes(receipt.status) && <button type="button" disabled={saving} onClick={() => void mutate(`goods-receipts/${receipt.id}/approve`, 'Goods receipt approved and inventory updated.')} className={actionClass}><Check size={13} aria-hidden="true"/>Approve receipt</button>}{receipt.status === 'SUBMITTED' && <button type="button" disabled={saving} onClick={() => { setDiscrepancyTarget(receipt); setDiscrepancyReason(''); }} className={actionClass}><X size={13} aria-hidden="true"/>Report issue</button>}</div></td></tr>)}</tbody></table></div> : <p className="p-5 text-sm text-[var(--portal-muted)]">No goods receipts found.</p>}</section>

    {receiptDraft && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"><form onSubmit={(event) => void submitReceipt(event)} role="dialog" aria-modal="true" aria-labelledby="goods-receipt-title" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border bg-white p-6 shadow-xl"><h2 id="goods-receipt-title" className="text-lg font-semibold text-[var(--portal-ink)]">Record received goods</h2><p className="mt-1 text-sm text-[var(--portal-muted)]">Enter received quantity and any damaged quantity for each purchase order line.</p><div className="mt-4 space-y-3">{receiptDraft.items.map((item) => { const values = receiptValues[item.id] ?? { received: '0', damaged: '0', reason: '' }; return <div key={item.id} className="rounded-xl border p-3"><p className="mb-3 text-sm font-semibold text-[var(--portal-ink)]">{item.variant.product.name} · {item.variant.variantName} · expected {item.expectedQty}</p><div className="grid gap-3 sm:grid-cols-3"><Field label="Received"><input type="number" min="0" max={item.expectedQty} step="1" value={values.received} onChange={(event) => setReceiptValues((current) => ({ ...current, [item.id]: { ...values, received: event.target.value } }))} className={inputClass}/></Field><Field label="Damaged"><input type="number" min="0" max={values.received || 0} step="1" value={values.damaged} onChange={(event) => setReceiptValues((current) => ({ ...current, [item.id]: { ...values, damaged: event.target.value } }))} className={inputClass}/></Field><Field label="Line note"><input maxLength={1000} value={values.reason} onChange={(event) => setReceiptValues((current) => ({ ...current, [item.id]: { ...values, reason: event.target.value } }))} className={inputClass}/></Field></div></div>; })}</div><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setReceiptDraft(null)} className="rounded-xl border px-4 py-2 text-sm font-semibold text-[var(--portal-muted)]">Close</button><button type="submit" disabled={saving} className="rounded-xl bg-[var(--portal-ink)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Submitting…' : 'Submit receipt'}</button></div></form></div>}
    {discrepancyTarget && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"><form onSubmit={(event) => void reportDiscrepancy(event)} role="dialog" aria-modal="true" aria-labelledby="receipt-discrepancy-title" className="w-full max-w-md rounded-2xl border bg-white p-6 shadow-xl"><h2 id="receipt-discrepancy-title" className="text-lg font-semibold text-[var(--portal-ink)]">Report receipt discrepancy</h2><label className="mt-4 block text-xs font-semibold text-[var(--portal-ink)]">Reason<textarea required maxLength={1000} rows={3} value={discrepancyReason} onChange={(event) => setDiscrepancyReason(event.target.value)} className={inputClass}/></label><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setDiscrepancyTarget(null)} className="rounded-xl border px-4 py-2 text-sm font-semibold text-[var(--portal-muted)]">Cancel</button><button type="submit" disabled={saving} className="rounded-xl bg-[var(--portal-ink)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Submit</button></div></form></div>}
  </div>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block text-xs font-semibold text-[var(--portal-ink)]">{label}{children}</label>;
}

const inputClass = 'mt-1.5 w-full rounded-xl border bg-white px-3 py-2.5 text-sm text-[var(--portal-text)] outline-none focus:ring-2 focus:ring-[var(--portal-green)]/30';
const actionClass = 'inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-semibold text-[var(--portal-ink)] disabled:opacity-50';
