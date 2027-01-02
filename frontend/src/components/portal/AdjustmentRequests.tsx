'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Check, ClipboardList, X } from 'lucide-react';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import ReasonDialog from '@/components/portal/ReasonDialog';
import { Pager } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import { Empty, Loading } from '@/components/ui/States';
import { useAdjustments, useApproveAdjustment, useRejectAdjustment } from '@/hook/inventory.hook';
import { usePaging } from '@/hook/paging.hook';
import { useVariantNames } from '@/hook/product.hook';

/** Requested changes to stock, which an Admin or Manager decides on. */
export default function AdjustmentRequests() {
  const { branches, membership, selectedBranchId } = usePortalAccess();
  const { page, goTo } = usePaging(selectedBranchId ?? '');
  const requests = useAdjustments(page, selectedBranchId ?? undefined);
  const variantName = useVariantNames();
  const approve = useApproveAdjustment();
  const reject = useRejectAdjustment();
  const [rejecting, setRejecting] = useState<string | null>(null);
  const rows = requests.data?.data;
  const canDecide = membership?.role !== 'STAFF';

  return (
    <section className="rounded-2xl border bg-card shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]">
      <div className="flex items-center gap-3 border-b px-5 py-4 sm:px-6">
        <span className="flex size-9 items-center justify-center rounded-xl bg-[var(--portal-green-soft)] text-[var(--portal-ink)]"><ClipboardList size={17} aria-hidden="true" /></span>
        <div>
          <h2 className="font-semibold text-[var(--portal-ink)]">Stock adjustment requests</h2>
          <p className="mt-1 text-xs text-[var(--portal-muted)]">{canDecide ? 'Review requests for your business or assigned branch.' : 'Requests for your assigned branch.'}</p>
        </div>
      </div>
      {requests.isPending && <Loading label="Loading adjustment requests…" />}
      {!rows && requests.error && <ErrorState error={requests.error} onRetry={() => void requests.refetch()} className="p-5 text-[var(--portal-danger)]" />}
      {rows?.length === 0 && <Empty>No adjustment requests found.</Empty>}
      {rows && rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-[var(--portal-canvas)] text-xs uppercase tracking-wide text-[var(--portal-muted)]">
              <tr><th className="px-5 py-3 font-semibold sm:px-6">Branch</th><th className="px-5 py-3 font-semibold">Requested</th><th className="px-5 py-3 font-semibold">Quantity</th><th className="px-5 py-3 font-semibold">Reason</th><th className="px-5 py-3 font-semibold">Status</th><th className="px-5 py-3 font-semibold">Actions</th></tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((request) => {
                const saving = (approve.isPending && approve.variables === request.id) || (reject.isPending && reject.variables.id === request.id);
                return (
                  <tr key={request.id}>
                    <td data-label="Branch" className="px-5 py-4 sm:px-6">
                      {branches.find(({ id }) => id === request.branchId)?.name ?? `Branch ${request.branchId.slice(0, 8)}`}
                      <Link href={`/portal/inventory/variants/${request.variantId}`} className="mt-1 block text-xs font-semibold text-[var(--portal-ink)] hover:underline">{variantName(request.variantId)}</Link>
                    </td>
                    <td data-label="Requested" className="px-5 py-4">
                      {new Date(request.createdAt).toLocaleString()}
                      <span className="mt-1 block text-xs text-[var(--portal-muted)]">Member {request.requestedById.slice(0, 8)}</span>
                    </td>
                    <td data-label="Quantity" className={`px-5 py-4 font-semibold ${request.requestedDelta > 0 ? 'text-emerald-700' : 'text-amber-700'}`}>{request.requestedDelta > 0 ? '+' : ''}{request.requestedDelta}</td>
                    <td data-label="Reason" className="max-w-64 px-5 py-4">
                      {request.reason}
                      {request.decisionReason && <span className="mt-1 block text-xs text-[var(--portal-muted)]">Decision: {request.decisionReason}</span>}
                    </td>
                    <td data-label="Status" className="px-5 py-4"><span className="rounded-full bg-[var(--portal-canvas)] px-2.5 py-1 text-xs font-semibold">{request.status}</span></td>
                    <td data-label="Actions" className="px-5 py-4">
                      {canDecide && request.status === 'PENDING' ? (
                        <div className="flex gap-2">
                          <button type="button" disabled={saving} onClick={() => approve.mutate(request.id)} className="inline-flex items-center gap-1 rounded-lg bg-[var(--portal-solid)] px-2.5 py-2 text-xs font-semibold text-white disabled:opacity-50"><Check size={14} aria-hidden="true" />Approve</button>
                          <button type="button" disabled={saving} onClick={() => setRejecting(request.id)} className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-semibold text-[var(--portal-ink)] disabled:opacity-50"><X size={14} aria-hidden="true" />Reject</button>
                        </div>
                      ) : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pager meta={requests.data?.meta ?? null} onPage={goTo} />

      {rejecting && (
        <ReasonDialog
          title="Reject adjustment request"
          description="A reason is required and will be saved with the decision."
          size="max-w-md"
          action="Reject request"
          busy={reject.isPending}
          onClose={() => setRejecting(null)}
          onSubmit={(reason) => reject.mutate({ id: rejecting, reason }, { onSuccess: () => setRejecting(null) })}
        />
      )}
    </section>
  );
}
