'use client';

import { Check, X } from 'lucide-react';
import { money } from '@/components/portal/ui';
import { useApproveRefund, useProcessRefund, useRejectRefund, useResolveRefund } from '@/hook/refund.hook';
import { confirmAction } from '@/libs/confirm';
import type { Refund } from '@/types/refund.type';
import { providerName } from '@/utils/order';

const action = 'inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-semibold text-[var(--portal-ink)] disabled:opacity-50';

/** What an Admin can do with a refund now. */
export default function RefundActions({ refund }: { refund: Refund }) {
  const approve = useApproveRefund(refund.id);
  const reject = useRejectRefund(refund.id);
  const process = useProcessRefund(refund.id);
  const resolve = useResolveRefund(refund.id);
  const saving = [approve, reject, process, resolve].some(({ isPending }) => isPending);

  const { payment, status } = refund;
  const amount = money(refund.amount);
  const online = payment?.method === 'ONLINE';
  // SSLCOMMERZ never confirmed this refund, so an Admin has to look it up in the merchant panel.
  const unanswered = status === 'PROCESSING' && payment?.provider === 'sslcommerz' && !refund.providerRefundId;

  const rejectRefund = async () => {
    if (await confirmAction(`Reject the refund of ${amount}? The customer will not get this amount back.`, 'Reject refund', true)) reject.mutate();
  };
  const sendRefund = async () => {
    const question = online
      ? `Send ${amount} back to the customer through ${payment.provider ? providerName(payment.provider) : 'the payment service'}? This cannot be undone.`
      : `Did you return ${amount} to the customer? This marks the refund as completed.`;
    if (await confirmAction(question, online ? 'Send refund' : 'Yes, complete refund')) process.mutate();
  };
  const answer = async (sent: boolean) => {
    const question = sent
      ? `Does the SSLCOMMERZ merchant panel show that ${refund.amount} was refunded?`
      : 'Does the SSLCOMMERZ merchant panel show no refund for this payment? You can then send it again.';
    if (await confirmAction(question, sent ? 'Yes, it was sent' : 'Yes, it was not sent')) resolve.mutate(sent);
  };

  return (
    <div className="flex flex-wrap gap-1.5">
      {status === 'PENDING' && (
        <>
          <button type="button" disabled={saving} onClick={() => approve.mutate()} className={action}><Check size={13} aria-hidden="true" />Approve</button>
          <button type="button" disabled={saving} onClick={() => void rejectRefund()} className={action}><X size={13} aria-hidden="true" />Reject</button>
        </>
      )}
      {unanswered && (
        <>
          <button type="button" disabled={saving} onClick={() => void answer(true)} className={action}><Check size={13} aria-hidden="true" />Money was sent</button>
          <button type="button" disabled={saving} onClick={() => void answer(false)} className={action}><X size={13} aria-hidden="true" />Not sent</button>
        </>
      )}
      {status === 'APPROVED' && <button type="button" disabled={saving} onClick={() => void sendRefund()} className={action}><Check size={13} aria-hidden="true" />{online ? 'Send refund' : 'Complete refund'}</button>}
      {status === 'PROCESSING' && online && !unanswered && <button type="button" disabled={saving} onClick={() => process.mutate()} className={action}><Check size={13} aria-hidden="true" />Check refund</button>}
    </div>
  );
}
