'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Check, PackageCheck, X } from 'lucide-react';
import { api, type InventoryRecord, type Product, type StockTransfer, type StockTransferStatus } from '@/libs/api';
import { usePortalAccess } from '@/components/portal/PortalAccess';

const transferStatuses: { value: StockTransferStatus; label: string }[] = [
  { value: 'REQUESTED', label: 'Requested' }, { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' }, { value: 'DISPATCHED', label: 'Dispatched' },
  { value: 'PARTIALLY_RECEIVED', label: 'Partially received' }, { value: 'RECEIVED', label: 'Received' },
  { value: 'DISCREPANCY', label: 'Discrepancy' }, { value: 'CANCELLED', label: 'Cancelled' },
];

export default function TransfersPage() {
  const { business, branches, membership, selectedBranch } = usePortalAccess();
  const [transfers, setTransfers] = useState<StockTransfer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [sourceBranchId, setSourceBranchId] = useState('');
  const [destinationBranchId, setDestinationBranchId] = useState('');
  const [sourceInventory, setSourceInventory] = useState<InventoryRecord[]>([]);
  const [variantId, setVariantId] = useState('');
  const [requestedQty, setRequestedQty] = useState('1');
  const [transferReason, setTransferReason] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reasonAction, setReasonAction] = useState<{ transfer: StockTransfer; action: 'reject' | 'report-discrepancy' } | null>(null);
  const [decisionReason, setDecisionReason] = useState('');
  const [receiving, setReceiving] = useState<StockTransfer | null>(null);
  const [receiveValues, setReceiveValues] = useState<Record<string, { quantity: string; damaged: string }>>({});

  const loadTransfers = useCallback(async () => {
    if (!business || !membership) return;
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: '1', limit: '100' });
      if (statusFilter) params.set('status', statusFilter);
      if (selectedBranch) params.set('branchId', selectedBranch.id);
      const [rows, catalog] = await Promise.all([
        api<StockTransfer[]>(`/businesses/${business.id}/stock-transfers?${params}`),
        api<Product[]>(`/products/${business.id}?page=1&limit=100`),
      ]);
      setTransfers(rows);
      setProducts(catalog);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not load stock transfers.');
    } finally {
      setLoading(false);
    }
  }, [business, membership, selectedBranch, statusFilter]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) void loadTransfers(); });
    return () => { active = false; };
  }, [loadTransfers]);

  useEffect(() => {
    if (!business || !sourceBranchId) {
      queueMicrotask(() => {
        setSourceInventory([]);
        setVariantId('');
      });
      return;
    }
    let active = true;
    queueMicrotask(() => {
      void api<InventoryRecord[]>(`/businesses/${business.id}/branches/${sourceBranchId}/inventory?page=1&limit=100`)
        .then((rows) => { if (active) setSourceInventory(rows.filter((row) => row.quantityAvailable > 0)); })
        .catch((problem: unknown) => { if (active) setError(problem instanceof Error ? problem.message : 'Could not read source stock.'); });
    });
    return () => { active = false; };
  }, [business, sourceBranchId]);

  const variantNames = useMemo(() => new Map(products.flatMap((product) => product.variants.map((variant) => [variant.id, `${product.name} · ${variant.variantName} · ${product.sku}`] as const))), [products]);

  const createTransfer = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!business || !sourceBranchId || !destinationBranchId || !variantId || !transferReason.trim()) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await api(`/businesses/${business.id}/stock-transfers`, 'POST', {
        sourceBranchId,
        destinationBranchId,
        reason: transferReason.trim(),
        items: [{ variantId, requestedQty: Number(requestedQty) }],
      });
      setNotice('Stock transfer request submitted. It must be approved by an Admin or Manager with source branch access.');
      setTransferReason('');
      setRequestedQty('1');
      await loadTransfers();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not create stock transfer.');
    } finally {
      setSaving(false);
    }
  };

  const mutate = async (transfer: StockTransfer, action: string, body?: unknown) => {
    if (!business) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await api(`/businesses/${business.id}/stock-transfers/${transfer.id}/${action}`, 'POST', body);
      setNotice(`Transfer ${transfer.id.slice(0, 8)} updated.`);
      setReasonAction(null);
      setDecisionReason('');
      setReceiving(null);
      await loadTransfers();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not update stock transfer.');
    } finally {
      setSaving(false);
    }
  };

  const submitReceipt = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!receiving) return;
    const items = receiving.items.flatMap((item) => {
      const remaining = item.dispatchedQty - item.receivedQty;
      const entered = receiveValues[item.id];
      const receivedQty = Number(entered?.quantity ?? remaining);
      const damagedQty = Number(entered?.damaged ?? 0);
      if (receivedQty <= 0) return [];
      return [{ itemId: item.id, receivedQty, damagedQty, acceptedQty: receivedQty - damagedQty }];
    });
    if (!items.length || items.some((item) => {
      const source = receiving.items.find((candidate) => candidate.id === item.itemId);
      const remaining = source ? source.dispatchedQty - source.receivedQty : 0;
      return !Number.isInteger(item.receivedQty) || !Number.isInteger(item.damagedQty) || item.receivedQty < 1 || item.damagedQty < 0 || item.acceptedQty < 0 || item.receivedQty > remaining;
    })) {
      setError('Enter valid received and damaged quantities within the remaining dispatched amount.');
      return;
    }
    void mutate(receiving, 'receive', { items });
  };

  if (!membership) return null;
  const isAdmin = membership.role === 'ADMIN';
  const canAccess = (branchId: string) => isAdmin || branches.some((branch) => branch.id === branchId);
  const canCreate = branches.length > 1;

  return <div className="mx-auto w-full max-w-[1440px]">
    <div className="mb-7"><p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--portal-green)]">Branch operations</p><h1 className="text-3xl font-semibold tracking-tight text-[var(--portal-ink)] sm:text-4xl">Stock transfers</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--portal-muted)]">Request, approve, dispatch, and receive inventory between active branches.</p></div>
    {(error || notice) && <p role={error ? 'alert' : 'status'} className={`mb-4 rounded-xl border bg-white px-4 py-3 text-sm ${error ? 'border-red-200 text-red-700' : 'text-[var(--portal-ink)]'}`}>{error || notice}</p>}
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_370px]">
      <section className="min-w-0 rounded-2xl border bg-white shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]"><div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4 sm:px-6"><div><h2 className="font-semibold text-[var(--portal-ink)]">Transfer requests</h2><p className="mt-1 text-xs text-[var(--portal-muted)]">{selectedBranch?.name ?? 'All branches'} · latest 100</p></div><label className="text-xs font-medium text-[var(--portal-muted)]">Status<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="ml-2 rounded-lg border bg-white px-2.5 py-2 text-xs text-[var(--portal-text)]"><option value="">All statuses</option>{transferStatuses.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label></div>
        {loading ? <p role="status" className="p-6 text-sm text-[var(--portal-muted)]">Loading transfers…</p> : transfers.length ? <div className="divide-y">{transfers.map((transfer) => <TransferRow key={transfer.id} transfer={transfer} sourceName={branches.find((branch) => branch.id === transfer.sourceBranchId)?.name ?? `Branch ${transfer.sourceBranchId.slice(0, 8)}`} destinationName={branches.find((branch) => branch.id === transfer.destinationBranchId)?.name ?? `Branch ${transfer.destinationBranchId.slice(0, 8)}`} variantNames={variantNames} membershipId={membership.id} isAdmin={isAdmin} canAccess={canAccess} saving={saving} onMutate={(action, body) => void mutate(transfer, action, body)} onReason={(action) => { setReasonAction({ transfer, action }); setDecisionReason(''); }} onReceive={() => { setReceiving(transfer); setReceiveValues(Object.fromEntries(transfer.items.map((item) => [item.id, { quantity: String(item.dispatchedQty - item.receivedQty), damaged: '0' }]))); }}/>)}</div> : <p className="p-6 text-sm text-[var(--portal-muted)]">No stock transfers match this view.</p>}
      </section>
      <form onSubmit={(event) => void createTransfer(event)} className="h-fit rounded-2xl border bg-white p-5 shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]"><div className="mb-5"><h2 className="font-semibold text-[var(--portal-ink)]">Request transfer</h2><p className="mt-1 text-xs leading-5 text-[var(--portal-muted)]">Choose a source branch with stock and a different destination.</p></div>{!canCreate ? <p className="rounded-xl bg-[var(--portal-canvas)] p-3 text-sm leading-6 text-[var(--portal-muted)]">A transfer requires access to at least two active branches. Ask an Admin to assign another branch or make the request from the destination branch.</p> : <div className="space-y-3.5"><label className="block text-xs font-semibold text-[var(--portal-ink)]">Source branch<select required value={sourceBranchId} onChange={(event) => { setSourceBranchId(event.target.value); setVariantId(''); }} className={inputClass}><option value="">Select source</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label><label className="block text-xs font-semibold text-[var(--portal-ink)]">Destination branch<select required value={destinationBranchId} onChange={(event) => setDestinationBranchId(event.target.value)} className={inputClass}><option value="">Select destination</option>{branches.filter((branch) => branch.id !== sourceBranchId).map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label><label className="block text-xs font-semibold text-[var(--portal-ink)]">Product variant<select required value={variantId} onChange={(event) => setVariantId(event.target.value)} className={inputClass}><option value="">Select available variant</option>{sourceInventory.map((record) => <option key={record.variantId} value={record.variantId}>{record.product.name} · {record.variant.variantName} · {record.quantityAvailable} available</option>)}</select></label><label className="block text-xs font-semibold text-[var(--portal-ink)]">Quantity<input required type="number" min="1" max={sourceInventory.find((record) => record.variantId === variantId)?.quantityAvailable ?? 1000000} step="1" value={requestedQty} onChange={(event) => setRequestedQty(event.target.value)} className={inputClass}/></label><label className="block text-xs font-semibold text-[var(--portal-ink)]">Reason<textarea required maxLength={1000} rows={3} value={transferReason} onChange={(event) => setTransferReason(event.target.value)} className={inputClass}/></label><button type="submit" disabled={saving || !sourceBranchId || !destinationBranchId || !variantId} className="w-full rounded-xl bg-[var(--portal-ink)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--portal-green)] disabled:cursor-not-allowed disabled:opacity-50">{saving ? 'Submitting…' : 'Submit transfer request'}</button></div>}</form>
    </div>
    {reasonAction && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setReasonAction(null); }}><form onSubmit={(event) => { event.preventDefault(); void mutate(reasonAction.transfer, reasonAction.action, reasonAction.action === 'reject' ? { reason: decisionReason.trim() } : { reason: decisionReason.trim() }); }} role="dialog" aria-modal="true" aria-labelledby="transfer-reason-title" className="w-full max-w-md rounded-2xl border bg-white p-6 shadow-xl"><h2 id="transfer-reason-title" className="text-lg font-semibold text-[var(--portal-ink)]">{reasonAction.action === 'reject' ? 'Reject transfer' : 'Report transfer discrepancy'}</h2><label className="mt-4 block text-xs font-semibold text-[var(--portal-ink)]">Reason<textarea required maxLength={1000} rows={3} value={decisionReason} onChange={(event) => setDecisionReason(event.target.value)} className={inputClass}/></label><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setReasonAction(null)} className="rounded-xl border px-4 py-2 text-sm font-semibold text-[var(--portal-muted)]">Cancel</button><button type="submit" disabled={saving} className="rounded-xl bg-[var(--portal-ink)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Submit</button></div></form></div>}
    {receiving && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"><form onSubmit={submitReceipt} role="dialog" aria-modal="true" aria-labelledby="transfer-receive-title" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border bg-white p-6 shadow-xl"><h2 id="transfer-receive-title" className="text-lg font-semibold text-[var(--portal-ink)]">Receive transfer</h2><p className="mt-1 text-sm text-[var(--portal-muted)]">Record quantities received at the destination. Accepted and damaged units must add up to received units.</p><div className="mt-4 space-y-3">{receiving.items.filter((item) => item.dispatchedQty > item.receivedQty).map((item) => { const values = receiveValues[item.id] ?? { quantity: '0', damaged: '0' }; return <div key={item.id} className="rounded-xl border p-3"><p className="mb-3 text-sm font-semibold text-[var(--portal-ink)]">{variantNames.get(item.variantId) ?? `Variant ${item.variantId.slice(0, 8)}`} · {item.dispatchedQty - item.receivedQty} remaining</p><div className="grid grid-cols-2 gap-3"><label className="text-xs font-semibold text-[var(--portal-ink)]">Received<input type="number" min="0" max={item.dispatchedQty - item.receivedQty} value={values.quantity} onChange={(event) => setReceiveValues((current) => ({ ...current, [item.id]: { ...values, quantity: event.target.value } }))} className={inputClass}/></label><label className="text-xs font-semibold text-[var(--portal-ink)]">Damaged<input type="number" min="0" max={values.quantity || 0} value={values.damaged} onChange={(event) => setReceiveValues((current) => ({ ...current, [item.id]: { ...values, damaged: event.target.value } }))} className={inputClass}/></label></div></div>; })}</div><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setReceiving(null)} className="rounded-xl border px-4 py-2 text-sm font-semibold text-[var(--portal-muted)]">Cancel</button><button type="submit" disabled={saving} className="rounded-xl bg-[var(--portal-ink)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Record receipt'}</button></div></form></div>}
  </div>;
}

function TransferRow({ transfer, sourceName, destinationName, variantNames, membershipId, isAdmin, canAccess, saving, onMutate, onReason, onReceive }: {
  transfer: StockTransfer;
  sourceName: string;
  destinationName: string;
  variantNames: Map<string, string>;
  membershipId: string;
  isAdmin: boolean;
  canAccess: (branchId: string) => boolean;
  saving: boolean;
  onMutate: (action: string, body?: unknown) => void;
  onReason: (action: 'reject' | 'report-discrepancy') => void;
  onReceive: () => void;
}) {
  const canManageSource = canAccess(transfer.sourceBranchId);
  const canManageDestination = canAccess(transfer.destinationBranchId);
  const canCancel = isAdmin || transfer.requestedById === membershipId;
  const remainingDispatch = transfer.items.filter((item) => item.approvedQty !== null && item.approvedQty > item.dispatchedQty);
  const actions: React.ReactNode[] = [];
  if (transfer.status === 'REQUESTED' && canManageSource) {
    actions.push(<button key="approve" type="button" disabled={saving} onClick={() => onMutate('approve')} className={actionClass}><Check size={13} aria-hidden="true"/>Approve</button>);
    actions.push(<button key="reject" type="button" disabled={saving} onClick={() => onReason('reject')} className={actionClass}><X size={13} aria-hidden="true"/>Reject</button>);
  }
  if (['APPROVED', 'DISPATCHED'].includes(transfer.status) && canManageSource && remainingDispatch.length) {
    actions.push(<button key="dispatch" type="button" disabled={saving} onClick={() => onMutate('dispatch', { items: remainingDispatch.map((item) => ({ itemId: item.id, dispatchedQty: item.approvedQty! - item.dispatchedQty })) })} className={actionClass}><ArrowLeftRight size={13} aria-hidden="true"/>Dispatch remaining</button>);
  }
  if (['DISPATCHED', 'PARTIALLY_RECEIVED'].includes(transfer.status) && canManageDestination) {
    actions.push(<button key="receive" type="button" disabled={saving} onClick={onReceive} className={actionClass}><PackageCheck size={13} aria-hidden="true"/>Receive stock</button>);
    actions.push(<button key="discrepancy" type="button" disabled={saving} onClick={() => onReason('report-discrepancy')} className={actionClass}><X size={13} aria-hidden="true"/>Report issue</button>);
  }
  if (['REQUESTED', 'APPROVED'].includes(transfer.status) && canCancel) actions.push(<button key="cancel" type="button" disabled={saving} onClick={() => onMutate('cancel')} className={actionClass}>Cancel</button>);
  return <article className="px-5 py-4 sm:px-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-[var(--portal-muted)]">{new Date(transfer.createdAt).toLocaleString()}</p><p className="mt-1 font-semibold text-[var(--portal-ink)]">{sourceName} <span className="mx-1 text-[var(--portal-green)]">→</span> {destinationName}</p><p className="mt-1 text-xs text-[var(--portal-muted)]">{transfer.reason ?? 'No reason supplied'} · {transfer.items.length} line(s)</p></div><div className="flex items-center gap-3"><Link href={`/portal/transfers/${transfer.id}`} className="text-xs font-semibold text-[var(--portal-green)] underline">Details</Link><span className="rounded-full bg-[var(--portal-green-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--portal-ink)]">{transfer.status.replaceAll('_', ' ')}</span></div></div><div className="mt-3 space-y-1 text-xs text-[var(--portal-muted)]">{transfer.items.map((item) => <p key={item.id}>{variantNames.get(item.variantId) ?? `Variant ${item.variantId.slice(0, 8)}`} · requested {item.requestedQty}{item.approvedQty !== null ? ` · approved ${item.approvedQty}` : ''} · dispatched {item.dispatchedQty} · received {item.receivedQty} ({item.acceptedQty} accepted, {item.damagedQty} damaged)</p>)}</div>{transfer.decisionReason && <p className="mt-2 text-xs font-medium text-amber-800">Decision: {transfer.decisionReason}</p>}{actions.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{actions}</div>}</article>;
}

const inputClass = 'mt-1.5 w-full rounded-xl border bg-white px-3 py-2.5 text-sm text-[var(--portal-text)] outline-none focus:ring-2 focus:ring-[var(--portal-green)]/30';
const actionClass = 'inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-semibold text-[var(--portal-ink)] disabled:opacity-50';
