'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Check, ClipboardCheck, RotateCcw, X } from 'lucide-react';
import { api, type RefundDetails, type ReturnRequest } from '@/libs/api';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { notify } from '@/libs/notify';
import { confirmAction } from '@/libs/confirm';
import { Modal } from '@/components/portal/ui';
import { Empty, Loading } from '@/components/ui/States';

type Tab = 'returns' | 'refunds';
type Condition = 'SELLABLE' | 'DAMAGED';

export default function ReturnsPage() {
  const { branches, membership } = usePortalAccess();
  const [tab, setTab] = useState<Tab>('returns');
  const [returns, setReturns] = useState<ReturnRequest[]>([]);
  const [refunds, setRefunds] = useState<RefundDetails[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [inspecting, setInspecting] = useState<ReturnRequest | null>(null);
  const [conditions, setConditions] = useState<Record<string, Condition>>({});
  const [rejecting, setRejecting] = useState<ReturnRequest | null>(null);
  const [rejectionNote, setRejectionNote] = useState('');

  const loadReturns = useCallback(async () => {
    if (!membership) return;
    setLoading(true);
    setError('');
    try {
      setReturns(await api<ReturnRequest[]>('/returns'));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not load return requests.');
    } finally {
      setLoading(false);
    }
  }, [membership]);

  const loadRefunds = useCallback(async () => {
    if (membership?.role !== 'ADMIN') return;
    setLoading(true);
    setError('');
    try {
      setRefunds(await api<RefundDetails[]>('/refunds'));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not load refund requests.');
    } finally {
      setLoading(false);
    }
  }, [membership]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) void (tab === 'returns' ? loadReturns() : loadRefunds()); });
    return () => { active = false; };
  }, [tab, loadReturns, loadRefunds]);

  const returnAction = async (request: ReturnRequest, action: 'inspect' | 'approve' | 'reject' | 'complete', body?: unknown) => {
    setSaving(true);
    try {
      await api(`/returns/${request.id}/${action}`, 'POST', body);
      notify.success(action === 'approve' ? 'Return approved. Stock and a pending refund were recorded.' : `Return ${action}ed.`);
      setInspecting(null);
      setRejecting(null);
      setRejectionNote('');
      await loadReturns();
    } catch (problem) {
      notify.error(problem instanceof Error ? problem.message : `Could not ${action} return request.`);
    } finally {
      setSaving(false);
    }
  };

  const submitInspection = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!inspecting) return;
    const items = inspecting.items.map((item) => ({ orderItemId: item.orderItemId, condition: conditions[item.id] }));
    if (items.some((item) => !item.condition)) {
      notify.warning('Choose a condition for every returned item.');
      return;
    }
    void returnAction(inspecting, 'inspect', { items });
  };

  const rejectReturn = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!rejecting || !rejectionNote.trim()) return;
    void returnAction(rejecting, 'reject', { note: rejectionNote.trim() });
  };

  const refundAction = async (refund: RefundDetails, action: 'approve' | 'reject' | 'process') => {
    setSaving(true);
    try {
      const result = await api<{ status: string } | null>(`/refunds/${refund.id}/${action}`, 'POST');
      notify.success(result?.status === 'PROCESSING' ? 'Refund sent. The payment service is still working on it.' : `Refund ${action === 'process' ? 'completed' : `${action}d`}.`);
    } catch (problem) {
      notify.error(problem instanceof Error ? problem.message : `Could not ${action} refund.`);
    } finally {
      // Also after an error: a refund without an answer is already in process.
      await loadRefunds();
      setSaving(false);
    }
  };

  const resolveRefund = async (refund: RefundDetails, sent: boolean) => {
    const question = sent
      ? `Does the SSLCOMMERZ merchant panel show that ${refund.amount} was refunded?`
      : 'Does the SSLCOMMERZ merchant panel show no refund for this payment? You can then send it again.';
    if (!(await confirmAction(question, sent ? 'Yes, it was sent' : 'Yes, it was not sent'))) return;
    setSaving(true);
    try {
      await api(`/refunds/${refund.id}/resolve`, 'POST', { sent });
      notify.success(sent ? 'Refund completed.' : 'You can send this refund again.');
    } catch (problem) {
      notify.error(problem instanceof Error ? problem.message : 'Could not record the refund result.');
    } finally {
      await loadRefunds();
      setSaving(false);
    }
  };

  if (!membership) return null;
  const isAdmin = membership.role === 'ADMIN';
  const canDecideReturns = membership.role === 'ADMIN' || membership.role === 'MANAGER';
  const visibleReturns = returns.filter((request) => isAdmin || branches.some((branch) => branch.id === request.branchId));

  return <div className="mx-auto w-full max-w-[1440px]">
    <div className="mb-7"><p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--portal-green)]">Customer care</p><h1 className="text-3xl font-semibold tracking-tight text-[var(--portal-ink)] sm:text-4xl">Returns and refunds</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--portal-muted)]">Inspect returned items, record decisions, and follow refund processing.</p></div>
    {error && <p role="alert" className="mb-4 rounded-xl border bg-card px-4 py-3 text-sm border-red-200 text-red-700">{error}</p>}
    <div className="mb-5 flex gap-2 border-b"><button type="button" onClick={() => setTab('returns')} aria-pressed={tab === 'returns'} className={`border-b-2 px-4 py-3 text-sm font-semibold ${tab === 'returns' ? 'border-[var(--portal-green)] text-[var(--portal-ink)]' : 'border-transparent text-[var(--portal-muted)]'}`}>Return requests</button>{isAdmin && <button type="button" onClick={() => setTab('refunds')} aria-pressed={tab === 'refunds'} className={`border-b-2 px-4 py-3 text-sm font-semibold ${tab === 'refunds' ? 'border-[var(--portal-green)] text-[var(--portal-ink)]' : 'border-transparent text-[var(--portal-muted)]'}`}>Refund queue</button>}</div>

    {tab === 'returns' ? <section className="rounded-2xl border bg-card shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]"><div className="flex items-center gap-3 border-b px-5 py-4 sm:px-6"><span className="flex size-9 items-center justify-center rounded-xl bg-[var(--portal-green-soft)] text-[var(--portal-ink)]"><RotateCcw size={17} aria-hidden="true"/></span><div><h2 className="font-semibold text-[var(--portal-ink)]">Return queue</h2><p className="mt-1 text-xs text-[var(--portal-muted)]">Requests are limited to your business and assigned branch scope.</p></div></div>{loading ? <Loading label="Loading returns…" /> : visibleReturns.length ? <div className="divide-y">{visibleReturns.map((request) => <article key={request.id} className="px-5 py-4 sm:px-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-[var(--portal-muted)]">{request.orderNumber ?? `Order ${request.orderId.slice(0, 8)}`} · {branches.find((branch) => branch.id === request.branchId)?.name ?? `Branch ${request.branchId.slice(0, 8)}`}</p><p className="mt-1 text-sm font-semibold text-[var(--portal-ink)]">{request.reason}</p><p className="mt-1 text-xs text-[var(--portal-muted)]">{new Date(request.createdAt).toLocaleString()} · {request.items.length} item(s)</p></div><span className="rounded-full bg-[var(--portal-green-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--portal-ink)]">{request.status}</span></div><div className="mt-3 space-y-1 text-xs text-[var(--portal-muted)]">{request.items.map((item) => <p key={item.id}>{item.quantity} × {item.name ?? `Order item ${item.orderItemId.slice(0, 8)}`} · {item.condition ?? 'Needs inspection'}</p>)}</div>{request.note && <p className="mt-2 text-xs font-medium text-amber-800">Decision note: {request.note}</p>}<ReturnActions request={request} canDecide={canDecideReturns} saving={saving} onInspect={() => { setInspecting(request); setConditions(Object.fromEntries(request.items.map((item) => [item.id, item.condition ?? 'SELLABLE']))); }} onReject={() => { setRejecting(request); setRejectionNote(''); }} onAction={(action) => void returnAction(request, action)}/></article>)}</div> : <Empty>No return requests found.</Empty>}</section> : <section className="rounded-2xl border bg-card shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]"><div className="flex items-center gap-3 border-b px-5 py-4 sm:px-6"><span className="flex size-9 items-center justify-center rounded-xl bg-[var(--portal-green-soft)] text-[var(--portal-ink)]"><ClipboardCheck size={17} aria-hidden="true"/></span><div><h2 className="font-semibold text-[var(--portal-ink)]">Refund queue</h2><p className="mt-1 text-xs text-[var(--portal-muted)]">Admin-only. Online payments are refunded through the service that took them. Record other refunds here after you return the money.</p></div></div>{loading ? <Loading label="Loading refunds…" /> : refunds.length ? <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-[var(--portal-canvas)] text-xs uppercase tracking-wide text-[var(--portal-muted)]"><tr><th className="px-5 py-3 font-semibold sm:px-6">Order</th><th className="px-5 py-3 font-semibold">Payment</th><th className="px-5 py-3 font-semibold">Amount</th><th className="px-5 py-3 font-semibold">Reason</th><th className="px-5 py-3 font-semibold">Status</th><th className="px-5 py-3 font-semibold">Actions</th></tr></thead><tbody className="divide-y">{refunds.map((refund) => <tr key={refund.id}><td data-label="Order" className="px-5 py-4 sm:px-6">{refund.orderNumber ?? refund.orderId.slice(0, 8)}<span className="mt-1 block text-xs text-[var(--portal-muted)]">{new Date(refund.createdAt).toLocaleDateString()}</span></td><td data-label="Payment" className="px-5 py-4">{refund.payment?.method ?? 'No payment'}</td><td data-label="Amount" className="px-5 py-4 font-semibold">{refund.amount}</td><td data-label="Reason" className="max-w-60 px-5 py-4">{refund.reason}</td><td data-label="Status" className="px-5 py-4"><span className="rounded-full bg-[var(--portal-canvas)] px-2.5 py-1 text-xs font-semibold">{refund.status}</span></td><td data-label="Actions" className="px-5 py-4"><div className="flex flex-wrap gap-1.5">{refund.status === 'PENDING' && <><button type="button" disabled={saving} onClick={() => void refundAction(refund, 'approve')} className={actionClass}><Check size={13} aria-hidden="true"/>Approve</button><button type="button" disabled={saving} onClick={() => void refundAction(refund, 'reject')} className={actionClass}><X size={13} aria-hidden="true"/>Reject</button></>}{isUnanswered(refund) && <><button type="button" disabled={saving} onClick={() => void resolveRefund(refund, true)} className={actionClass}><Check size={13} aria-hidden="true"/>Money was sent</button><button type="button" disabled={saving} onClick={() => void resolveRefund(refund, false)} className={actionClass}><X size={13} aria-hidden="true"/>Not sent</button></>}{!isUnanswered(refund) && (refund.status === 'APPROVED' || (refund.status === 'PROCESSING' && refund.payment?.method === 'ONLINE')) && <button type="button" disabled={saving} onClick={() => void refundAction(refund, 'process')} className={actionClass}><Check size={13} aria-hidden="true"/>{refund.status === 'PROCESSING' ? 'Check refund' : refund.payment?.method === 'ONLINE' ? 'Send refund' : 'Complete refund'}</button>}</div></td></tr>)}</tbody></table></div> : <Empty>No refunds found.</Empty>}</section>}

    {inspecting && <Modal title="Inspect return" description="Record a condition for every item. Sellable items return to available stock; damaged items are tracked as damaged." size="max-w-xl" keepOpen onClose={() => setInspecting(null)}><form onSubmit={submitInspection}><div className="space-y-3">{inspecting.items.map((item) => <label key={item.id} className="flex items-center justify-between gap-3 rounded-xl border p-3 text-sm"><span className="font-medium text-[var(--portal-ink)]">{item.quantity} × {item.name ?? `Order item ${item.orderItemId.slice(0, 8)}`}</span><select value={conditions[item.id] ?? 'SELLABLE'} onChange={(event) => setConditions((current) => ({ ...current, [item.id]: event.target.value as Condition }))} className="rounded-lg border bg-card px-2.5 py-2 text-xs"><option value="SELLABLE">Sellable</option><option value="DAMAGED">Damaged</option></select></label>)}</div><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setInspecting(null)} className="rounded-xl border px-4 py-2 text-sm font-semibold text-[var(--portal-muted)]">Cancel</button><button type="submit" disabled={saving} className="rounded-xl bg-[var(--portal-solid)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Save inspection</button></div></form></Modal>}
    {rejecting && <Modal title="Reject return request" size="max-w-md" keepOpen onClose={() => setRejecting(null)}><form onSubmit={rejectReturn}><label className="block text-xs font-semibold text-[var(--portal-ink)]">Decision note<textarea required minLength={3} maxLength={300} rows={3} value={rejectionNote} onChange={(event) => setRejectionNote(event.target.value)} className={inputClass}/></label><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setRejecting(null)} className="rounded-xl border px-4 py-2 text-sm font-semibold text-[var(--portal-muted)]">Cancel</button><button type="submit" disabled={saving} className="rounded-xl bg-[var(--portal-solid)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Reject request</button></div></form></Modal>}
  </div>;
}

/** SSLCOMMERZ never confirmed this refund, so an Admin has to look it up in the merchant panel. */
const isUnanswered = (refund: RefundDetails) => refund.status === 'PROCESSING' && refund.payment?.provider === 'sslcommerz' && !refund.providerRefundId;

function ReturnActions({ request, canDecide, saving, onInspect, onReject, onAction }: { request: ReturnRequest; canDecide: boolean; saving: boolean; onInspect: () => void; onReject: () => void; onAction: (action: 'approve' | 'complete') => void }) {
  return <div className="mt-3 flex flex-wrap gap-2">{request.status === 'REQUESTED' && <button type="button" disabled={saving} onClick={onInspect} className={actionClass}><ClipboardCheck size={13} aria-hidden="true"/>Inspect</button>}{canDecide && ['REQUESTED', 'INSPECTED'].includes(request.status) && <button type="button" disabled={saving} onClick={onReject} className={actionClass}><X size={13} aria-hidden="true"/>Reject</button>}{canDecide && request.status === 'INSPECTED' && <button type="button" disabled={saving} onClick={() => onAction('approve')} className={actionClass}><Check size={13} aria-hidden="true"/>Approve and refund</button>}{canDecide && request.status === 'APPROVED' && <button type="button" disabled={saving} onClick={() => onAction('complete')} className={actionClass}><Check size={13} aria-hidden="true"/>Complete return</button>}</div>;
}

const inputClass = 'mt-1.5 w-full rounded-xl border bg-card px-3 py-2.5 text-sm text-[var(--portal-text)] outline-none focus:ring-2 focus:ring-[var(--portal-green)]/30';
const actionClass = 'inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-semibold text-[var(--portal-ink)] disabled:opacity-50';
