'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowLeftRight, Check, PackageCheck, X } from 'lucide-react';
import ReceivedItemsForm from '@/components/forms/ReceivedItemsForm';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import ReasonDialog from '@/components/portal/ReasonDialog';
import { Modal } from '@/components/portal/ui';
import { unsentItems, useApproveTransfer, useCancelTransfer, useDispatchTransfer, useReceiveTransfer, useRejectTransfer, useReportTransferIssue } from '@/hook/transfer.hook';
import { confirmAction } from '@/libs/confirm';
import type { StockTransfer } from '@/types/transfer.type';

const action = 'inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-semibold text-[var(--portal-ink)] disabled:opacity-50';

interface TransferRowProps {
  transfer: StockTransfer;
  variantName: (variantId: string) => string;
}

/** One transfer with what the person may do with it now. */
export default function TransferRow({ transfer, variantName }: TransferRowProps) {
  const { branches, membership } = usePortalAccess();
  const [dialog, setDialog] = useState<'reject' | 'receive' | 'issue' | null>(null);
  const approve = useApproveTransfer(transfer.id);
  const reject = useRejectTransfer(transfer.id);
  const send = useDispatchTransfer(transfer);
  const receive = useReceiveTransfer(transfer.id);
  const report = useReportTransferIssue(transfer.id);
  const cancel = useCancelTransfer(transfer.id);
  const saving = [approve, reject, send, receive, report, cancel].some(({ isPending }) => isPending);

  const branchName = (branchId: string) => branches.find(({ id }) => id === branchId)?.name ?? `Branch ${branchId.slice(0, 8)}`;
  const isAdmin = membership?.role === 'ADMIN';
  const worksAt = (branchId: string) => isAdmin || branches.some(({ id }) => id === branchId);
  const { status } = transfer;
  const atSource = worksAt(transfer.sourceBranchId);
  const atDestination = worksAt(transfer.destinationBranchId);
  const canDecide = status === 'REQUESTED' && atSource && membership?.role !== 'STAFF';
  const canSend = ['APPROVED', 'DISPATCHED'].includes(status) && atSource && unsentItems(transfer).length > 0;
  const canReceive = ['DISPATCHED', 'PARTIALLY_RECEIVED'].includes(status) && atDestination;
  const canCancel = ['REQUESTED', 'APPROVED'].includes(status) && (isAdmin || transfer.requestedById === membership?.id);
  const close = () => setDialog(null);

  const confirmCancel = async () => {
    if (await confirmAction(`Cancel the transfer from ${branchName(transfer.sourceBranchId)} to ${branchName(transfer.destinationBranchId)}?`, 'Cancel transfer', true)) cancel.mutate();
  };

  return (
    <article className="px-5 py-4 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--portal-muted)]">{new Date(transfer.createdAt).toLocaleString()}</p>
          <p className="mt-1 font-semibold text-[var(--portal-ink)]">{branchName(transfer.sourceBranchId)} <span className="mx-1 text-[var(--portal-green)]">→</span> {branchName(transfer.destinationBranchId)}</p>
          <p className="mt-1 text-xs text-[var(--portal-muted)]">{transfer.reason ?? 'No reason supplied'} · {transfer.items.length} line(s)</p>
        </div>
        <div className="flex items-center gap-3">
          <Link href={`/portal/transfers/${transfer.id}`} className="inline-flex items-center text-xs font-semibold text-[var(--portal-green)] underline">Details</Link>
          <span className="rounded-full bg-[var(--portal-green-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--portal-ink)]">{status.replaceAll('_', ' ')}</span>
        </div>
      </div>
      <div className="mt-3 space-y-1 text-xs text-[var(--portal-muted)]">
        {transfer.items.map((item) => (
          <p key={item.id}>{variantName(item.variantId)} · requested {item.requestedQty}{item.approvedQty !== null && ` · approved ${item.approvedQty}`} · dispatched {item.dispatchedQty} · received {item.receivedQty} ({item.acceptedQty} accepted, {item.damagedQty} damaged)</p>
        ))}
      </div>
      {transfer.decisionReason && <p className="mt-2 text-xs font-medium text-amber-800">Decision: {transfer.decisionReason}</p>}
      {(canDecide || canSend || canReceive || canCancel) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {canDecide && <button type="button" disabled={saving} onClick={() => approve.mutate()} className={action}><Check size={13} aria-hidden="true" />Approve</button>}
          {canDecide && <button type="button" disabled={saving} onClick={() => setDialog('reject')} className={action}><X size={13} aria-hidden="true" />Reject</button>}
          {canSend && <button type="button" disabled={saving} onClick={() => send.mutate()} className={action}><ArrowLeftRight size={13} aria-hidden="true" />Dispatch remaining</button>}
          {canReceive && <button type="button" disabled={saving} onClick={() => setDialog('receive')} className={action}><PackageCheck size={13} aria-hidden="true" />Receive stock</button>}
          {canReceive && <button type="button" disabled={saving} onClick={() => setDialog('issue')} className={action}><X size={13} aria-hidden="true" />Report issue</button>}
          {canCancel && <button type="button" disabled={saving} onClick={() => void confirmCancel()} className={action}>Cancel</button>}
        </div>
      )}

      {dialog === 'reject' && <ReasonDialog title="Reject transfer" size="max-w-md" action="Reject transfer" busy={reject.isPending} onClose={close} onSubmit={(reason) => reject.mutate(reason, { onSuccess: close })} />}
      {dialog === 'issue' && <ReasonDialog title="Report transfer discrepancy" size="max-w-md" action="Report issue" busy={report.isPending} onClose={close} onSubmit={(reason) => report.mutate(reason, { onSuccess: close })} />}
      {dialog === 'receive' && (
        <Modal title="Receive transfer" description="Record quantities received at the destination. Accepted and damaged units must add up to received units." size="max-w-2xl" keepOpen onClose={close}>
          <ReceivedItemsForm
            lines={transfer.items
              .map(({ id, variantId, dispatchedQty, receivedQty }) => ({ itemId: id, title: `${variantName(variantId)} · ${dispatchedQty - receivedQty} remaining`, most: dispatchedQty - receivedQty }))
              .filter(({ most }) => most > 0)}
            action="Record receipt"
            busy={receive.isPending}
            onClose={close}
            onSubmit={(items) => receive.mutate(items, { onSuccess: close })}
          />
        </Modal>
      )}
    </article>
  );
}
