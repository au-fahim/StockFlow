'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Check, ReceiptText, RotateCcw, Truck, X } from 'lucide-react';
import { api, type BusinessOrder, type OrderStatus } from '@/libs/api';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { notify } from '@/libs/notify';
import SearchSelect from '@/components/ui/SearchSelect';
import { ReceiptDialog } from '@/components/portal/Receipt';
import { Modal } from '@/components/portal/ui';
import { Empty, Loading } from '@/components/ui/States';

const statuses: { value: OrderStatus; label: string }[] = [
  { value: 'PENDING_BRANCH_CONFIRMATION', label: 'Pending confirmation' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'PROCESSING', label: 'Processing' },
  { value: 'READY_FOR_PICKUP', label: 'Ready for pickup' },
  { value: 'OUT_FOR_DELIVERY', label: 'Out for delivery' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'EXPIRED', label: 'Expired' },
  { value: 'DELIVERY_FAILED', label: 'Delivery failed' },
];

export default function OrdersPage() {
  const { business, branches, membership, selectedBranch } = usePortalAccess();
  const [orders, setOrders] = useState<BusinessOrder[]>([]);
  const [status, setStatus] = useState('');
  const [source, setSource] = useState('');
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState('');
  const [error, setError] = useState('');
  const [reasonTarget, setReasonTarget] = useState<{ order: BusinessOrder; action: 'reject' | 'cancel' | 'delivery-failed' } | null>(null);
  const [reason, setReason] = useState('');
  const [receiptOrder, setReceiptOrder] = useState<BusinessOrder | null>(null);

  const loadOrders = useCallback(async () => {
    if (!business || !membership) return;
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: '1', limit: '100' });
      if (status) params.set('status', status);
      if (source) params.set('source', source);
      if (selectedBranch) params.set('branchId', selectedBranch.id);
      setOrders(await api<BusinessOrder[]>(`/businesses/${business.id}/orders?${params}`));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not load orders.');
    } finally {
      setLoading(false);
    }
  }, [business, membership, selectedBranch, status, source]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) void loadOrders(); });
    return () => { active = false; };
  }, [loadOrders]);

  const transition = async (order: BusinessOrder, action: string, reasonText?: string) => {
    if (!business) return;
    setSavingId(order.id);
    try {
      if (action === 'confirm' || action === 'reject' || action === 'cancel') {
        await api(`/businesses/${business.id}/orders/${order.id}/${action}`, 'POST', action === 'confirm' ? undefined : { reason: reasonText });
      } else {
        const nextStatus = action === 'delivery-failed' ? 'DELIVERY_FAILED' : action;
        await api(`/businesses/${business.id}/orders/${order.id}/status`, 'PATCH', { status: nextStatus, ...(reasonText ? { reason: reasonText } : {}) });
      }
      notify.success(`Order ${order.orderNumber} updated.`);
      setReasonTarget(null);
      setReason('');
      await loadOrders();
    } catch (problem) {
      notify.error(problem instanceof Error ? problem.message : 'Could not update the order.');
    } finally {
      setSavingId('');
    }
  };

  if (!membership) return null;
  return <div className="mx-auto w-full max-w-[1440px]">
    <div className="mb-7"><p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--portal-green)]">Branch operations</p><h1 className="text-3xl font-semibold tracking-tight text-[var(--portal-ink)] sm:text-4xl">Orders</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--portal-muted)]">Review orders and move them through the backend-approved fulfillment steps.</p></div>
    {error && <p role="alert" className="mb-4 rounded-xl border bg-card px-4 py-3 text-sm border-red-200 text-red-700">{error}</p>}
    <section className="rounded-2xl border bg-card shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]"><div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4 sm:px-6"><div><h2 className="font-semibold text-[var(--portal-ink)]">Order queue</h2><p className="mt-1 text-xs text-[var(--portal-muted)]">{selectedBranch?.name ?? (membership.role === 'ADMIN' ? 'All active branches' : 'Assigned branches')} · latest 100</p></div><div className="flex flex-wrap gap-2"><label className="flex items-center gap-2 text-xs font-medium text-[var(--portal-muted)]">Status<SearchSelect value={status} onChange={setStatus} className="min-w-44 rounded-lg border bg-card px-2.5 py-2 text-xs text-[var(--portal-text)]" options={[{ value: '', label: 'All statuses' }, ...statuses]}/></label><label className="text-xs font-medium text-[var(--portal-muted)]">Channel<select value={source} onChange={(event) => setSource(event.target.value)} className="ml-2 rounded-lg border bg-card px-2.5 py-2 text-xs text-[var(--portal-text)]"><option value="">All channels</option><option value="ONLINE">Online</option><option value="POS">POS</option></select></label></div></div>
      {loading ? <Loading label="Loading orders…" /> : orders.length ? <div className="overflow-x-auto"><table className="w-full min-w-[1000px] text-left text-sm"><thead className="bg-[var(--portal-canvas)] text-xs uppercase tracking-wide text-[var(--portal-muted)]"><tr><th className="px-5 py-3 font-semibold sm:px-6">Order</th><th className="px-5 py-3 font-semibold">Branch</th><th className="px-5 py-3 font-semibold">Items</th><th className="px-5 py-3 font-semibold">Fulfillment</th><th className="px-5 py-3 font-semibold">Total</th><th className="px-5 py-3 font-semibold">Status</th><th className="px-5 py-3 font-semibold">Next actions</th></tr></thead><tbody className="divide-y">{orders.map((order) => <tr key={order.id}><td data-label="Order" className="px-5 py-4 sm:px-6"><Link href={`/portal/orders/${order.id}`} className="block font-semibold text-[var(--portal-ink)] hover:underline">{order.orderNumber}</Link><span className="mt-1 block text-xs text-[var(--portal-muted)]">{order.source} · {new Date(order.placedAt).toLocaleString()}</span></td><td data-label="Branch" className="px-5 py-4">{branches.find((branch) => branch.id === order.branchId)?.name ?? `Branch ${order.branchId.slice(0, 8)}`}</td><td data-label="Items" className="max-w-56 px-5 py-4">{order.items.map((item) => `${item.quantity} × ${item.productNameSnapshot}`).join(', ')}</td><td data-label="Fulfillment" className="px-5 py-4">{order.fulfillmentType.replaceAll('_', ' ')}</td><td data-label="Total" className="px-5 py-4 font-semibold">{order.grandTotal}</td><td data-label="Status" className="px-5 py-4"><span className="rounded-full bg-[var(--portal-canvas)] px-2.5 py-1 text-xs font-semibold">{statusLabel(order.orderStatus)}</span></td><td data-label="Next actions" className="px-5 py-4"><ActionButtons order={order} saving={savingId === order.id} onReceipt={() => setReceiptOrder(order)} onTransition={(action) => void transition(order, action)} onReason={(action) => { setReasonTarget({ order, action }); setReason(''); }}/></td></tr>)}</tbody></table></div> : <Empty>No orders match the selected filters.</Empty>}
    </section>
    {receiptOrder && <ReceiptDialog orderId={receiptOrder.id} orderNumber={receiptOrder.orderNumber} onClose={() => setReceiptOrder(null)} />}
    {reasonTarget && <Modal title={reasonTitle(reasonTarget.action)} description={<>Order {reasonTarget.order.orderNumber}. This reason will be recorded in order history.</>} size="max-w-md" onClose={() => setReasonTarget(null)}><form onSubmit={(event) => { event.preventDefault(); void transition(reasonTarget.order, reasonTarget.action, reason.trim()); }}><label className="block text-xs font-semibold text-[var(--portal-ink)]">Reason<textarea required maxLength={1000} rows={3} value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1.5 w-full rounded-xl border px-3 py-2.5 text-sm"/></label><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setReasonTarget(null)} className="rounded-xl border px-4 py-2 text-sm font-semibold text-[var(--portal-muted)]">Cancel</button><button type="submit" disabled={Boolean(savingId)} className="rounded-xl bg-[var(--portal-solid)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Confirm</button></div></form></Modal>}
  </div>;
}

function ActionButtons({ order, saving, onReceipt, onTransition, onReason }: { order: BusinessOrder; saving: boolean; onReceipt: () => void; onTransition: (action: string) => void; onReason: (action: 'reject' | 'cancel' | 'delivery-failed') => void }) {
  const button = (label: string, action: string, icon: React.ReactNode) => <button key={action} type="button" disabled={saving} onClick={() => onTransition(action)} className="inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-semibold text-[var(--portal-ink)] disabled:opacity-50">{icon}{label}</button>;
  const reasonButton = (label: string, action: 'reject' | 'cancel' | 'delivery-failed') => <button key={action} type="button" disabled={saving} onClick={() => onReason(action)} className="inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-semibold text-[var(--portal-ink)] disabled:opacity-50"><X size={13} aria-hidden="true"/>{label}</button>;
  const icon = <Check size={13} aria-hidden="true"/>;
  let actions: React.ReactNode[] = [];
  if (order.orderStatus === 'PENDING_BRANCH_CONFIRMATION') actions = [button('Confirm', 'confirm', icon), reasonButton('Reject', 'reject')];
  else if (order.orderStatus === 'CONFIRMED') actions = [button('Start processing', 'PROCESSING', <RotateCcw size={13} aria-hidden="true"/>), reasonButton('Cancel', 'cancel')];
  else if (order.orderStatus === 'PROCESSING') actions = order.fulfillmentType === 'PICKUP'
    ? [button('Ready for pickup', 'READY_FOR_PICKUP', icon)]
    : order.fulfillmentType === 'DELIVERY'
      ? [button('Out for delivery', 'OUT_FOR_DELIVERY', <Truck size={13} aria-hidden="true"/>)]
      : [button('Complete', 'COMPLETED', icon)];
  else if (order.orderStatus === 'READY_FOR_PICKUP') actions = [button('Complete', 'COMPLETED', icon)];
  else if (order.orderStatus === 'OUT_FOR_DELIVERY') actions = [button('Complete', 'COMPLETED', icon), reasonButton('Delivery failed', 'delivery-failed')];
  else if (order.orderStatus === 'COMPLETED') actions = [<button key="receipt" type="button" onClick={onReceipt} className="inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-semibold text-[var(--portal-ink)]"><ReceiptText size={13} aria-hidden="true"/>Open receipt</button>];
  return actions.length ? <div className="flex flex-wrap gap-1.5">{actions}</div> : <span className="text-xs text-[var(--portal-muted)]">No actions</span>;
}

function statusLabel(status: OrderStatus) { return statuses.find((item) => item.value === status)?.label ?? status; }
function reasonTitle(action: 'reject' | 'cancel' | 'delivery-failed') { return action === 'reject' ? 'Reject order' : action === 'cancel' ? 'Cancel order' : 'Record delivery failure'; }
