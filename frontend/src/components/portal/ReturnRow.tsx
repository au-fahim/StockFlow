'use client';

import { useState } from 'react';
import { Check, ClipboardCheck, X } from 'lucide-react';
import InspectReturnForm from '@/components/forms/InspectReturnForm';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import ReasonDialog from '@/components/portal/ReasonDialog';
import { Modal } from '@/components/portal/ui';
import { useApproveReturn, useCompleteReturn, useRejectReturn } from '@/hook/business-return.hook';
import { decisionNoteSchema } from '@/schemas/return.schema';
import type { ReturnRequest } from '@/types/return.type';
import { returnItemName } from '@/utils/order';

const action = 'inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-semibold text-[var(--portal-ink)] disabled:opacity-50';

/** One return with what the person may do with it now. Staff only inspect the items. */
export default function ReturnRow({ request }: { request: ReturnRequest }) {
  const { branches, membership } = usePortalAccess();
  const [dialog, setDialog] = useState<'inspect' | 'reject' | null>(null);
  const approve = useApproveReturn(request.id);
  const reject = useRejectReturn(request.id);
  const complete = useCompleteReturn(request.id);
  const saving = approve.isPending || reject.isPending || complete.isPending;

  const { status } = request;
  const decides = membership?.role !== 'STAFF';
  const branchName = branches.find(({ id }) => id === request.branchId)?.name ?? `Branch ${request.branchId.slice(0, 8)}`;
  const close = () => setDialog(null);

  return (
    <article className="px-5 py-4 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--portal-muted)]">{request.orderNumber ?? `Order ${request.orderId.slice(0, 8)}`} · {branchName}</p>
          <p className="mt-1 break-words text-sm font-semibold text-[var(--portal-ink)]">{request.reason}</p>
          <p className="mt-1 text-xs text-[var(--portal-muted)]">{new Date(request.createdAt).toLocaleString()} · {request.items.length} item(s)</p>
        </div>
        <span className="rounded-full bg-[var(--portal-green-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--portal-ink)]">{status}</span>
      </div>
      <div className="mt-3 space-y-1 text-xs text-[var(--portal-muted)]">
        {request.items.map((item) => <p key={item.id}>{returnItemName(item)} · {item.condition ?? 'Needs inspection'}</p>)}
      </div>
      {request.note && <p className="mt-2 text-xs font-medium text-amber-800">Decision note: {request.note}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {status === 'REQUESTED' && <button type="button" disabled={saving} onClick={() => setDialog('inspect')} className={action}><ClipboardCheck size={13} aria-hidden="true" />Inspect</button>}
        {decides && ['REQUESTED', 'INSPECTED'].includes(status) && <button type="button" disabled={saving} onClick={() => setDialog('reject')} className={action}><X size={13} aria-hidden="true" />Reject</button>}
        {decides && status === 'INSPECTED' && <button type="button" disabled={saving} onClick={() => approve.mutate()} className={action}><Check size={13} aria-hidden="true" />Approve and refund</button>}
        {decides && status === 'APPROVED' && <button type="button" disabled={saving} onClick={() => complete.mutate()} className={action}><Check size={13} aria-hidden="true" />Complete return</button>}
      </div>
      {dialog === 'inspect' && (
        <Modal title="Inspect return" description="Record a condition for every item. Sellable items return to available stock; damaged items are tracked as damaged." size="max-w-xl" keepOpen onClose={close}>
          <InspectReturnForm request={request} onClose={close} />
        </Modal>
      )}
      {dialog === 'reject' && (
        <ReasonDialog title="Reject return request" size="max-w-md" keepOpen label="Decision note" action="Reject request" schema={decisionNoteSchema} maxLength={300} busy={reject.isPending} onClose={close} onSubmit={(note) => reject.mutate(note, { onSuccess: close })} />
      )}
    </article>
  );
}
