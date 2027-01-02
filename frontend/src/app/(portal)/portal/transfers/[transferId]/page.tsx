'use client';

import { useParams } from 'next/navigation';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { Badge, Card, DataTable, dateTime, Details, label, PageHeader, Timeline } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import { Loading } from '@/components/ui/States';
import { useVariantNames } from '@/hook/product.hook';
import { useTransfer } from '@/hook/transfer.hook';

export default function TransferPage() {
  const { transferId } = useParams<{ transferId: string }>();
  const { branches } = usePortalAccess();
  const variantName = useVariantNames();
  const { data, isPending, error, refetch } = useTransfer(transferId);
  const branchName = (branchId: string) => branches.find(({ id }) => id === branchId)?.name ?? `Branch ${branchId.slice(0, 8)}`;

  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <PageHeader eyebrow="Stock transfer" title={data ? `${branchName(data.sourceBranchId)} → ${branchName(data.destinationBranchId)}` : 'Transfer'} back={{ href: '/portal/transfers', label: 'Back to transfers' }}>{data && <Badge value={data.status} />}</PageHeader>
      {isPending && <Loading label="Loading transfer…" />}
      {!data && error && <ErrorState error={error} onRetry={() => void refetch()} className="text-[var(--portal-danger)]" />}
      {data && (
        <>
          <Card title="Request"><Details items={[['Requested', dateTime(data.createdAt)], ['Reason', data.reason], ['Decision note', data.decisionReason], ['Transfer ID', data.id]]} /></Card>
          <Card title="Items">
            <DataTable
              columns={['Product', 'Requested', 'Approved', 'Dispatched', 'Received', 'Accepted', 'Damaged']}
              empty="No items."
              rows={data.items.map((item) => ({ key: item.id, cells: [variantName(item.variantId), item.requestedQty, item.approvedQty ?? '—', item.dispatchedQty, item.receivedQty, item.acceptedQty, item.damagedQty] }))}
            />
          </Card>
          <Card title="History"><Timeline items={(data.events ?? []).map((event) => ({ id: event.id, title: label(event.eventType), note: event.reason, at: event.createdAt }))} /></Card>
        </>
      )}
    </div>
  );
}
