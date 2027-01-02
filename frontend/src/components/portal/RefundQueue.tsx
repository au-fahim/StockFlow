'use client';

import { ClipboardCheck } from 'lucide-react';
import QueueCard from '@/components/portal/QueueCard';
import RefundActions from '@/components/portal/RefundActions';
import { Pager } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import { Empty, Loading } from '@/components/ui/States';
import { usePaging } from '@/hook/paging.hook';
import { useRefunds } from '@/hook/refund.hook';
import { pageOf } from '@/utils/pages';

const PAGE_SIZE = 20;
const columns = ['Order', 'Payment', 'Amount', 'Reason', 'Status', 'Actions'];
const cell = 'px-5 py-4';

export default function RefundQueue() {
  const { data, isPending, error, refetch } = useRefunds();
  const { page, goTo } = usePaging();
  const shown = data && pageOf(data, page, PAGE_SIZE);

  return (
    <QueueCard icon={ClipboardCheck} title="Refund queue" description="Admin-only. Online payments are refunded through the service that took them. Record other refunds here after you return the money.">
      {isPending && <Loading label="Loading refunds…" />}
      {!data && error && <ErrorState error={error} onRetry={() => void refetch()} className="p-5 text-[var(--portal-danger)]" />}
      {shown?.data.length === 0 && <Empty>No refunds found.</Empty>}
      {shown && shown.data.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-[var(--portal-canvas)] text-xs uppercase tracking-wide text-[var(--portal-muted)]">
              <tr>{columns.map((column, index) => <th key={column} className={`px-5 py-3 font-semibold ${index === 0 ? 'sm:px-6' : ''}`}>{column}</th>)}</tr>
            </thead>
            <tbody className="divide-y">
              {shown.data.map((refund) => (
                <tr key={refund.id}>
                  <td data-label="Order" className={`${cell} sm:px-6`}>{refund.orderNumber ?? refund.orderId.slice(0, 8)}<span className="mt-1 block text-xs text-[var(--portal-muted)]">{new Date(refund.createdAt).toLocaleDateString()}</span></td>
                  <td data-label="Payment" className={cell}>{refund.payment?.method ?? 'No payment'}</td>
                  <td data-label="Amount" className={`${cell} font-semibold`}>{refund.amount}</td>
                  <td data-label="Reason" className={`max-w-60 ${cell}`}>{refund.reason}</td>
                  <td data-label="Status" className={cell}><span className="rounded-full bg-[var(--portal-canvas)] px-2.5 py-1 text-xs font-semibold">{refund.status}</span></td>
                  <td data-label="Actions" className={cell}><RefundActions refund={refund} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager meta={shown?.meta ?? null} onPage={goTo} />
    </QueueCard>
  );
}
