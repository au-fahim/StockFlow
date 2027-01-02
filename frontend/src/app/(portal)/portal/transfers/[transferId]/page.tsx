'use client';

import { useParams } from 'next/navigation';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { Badge, Card, DataTable, dateTime, Details, label, Notice, PageHeader, Timeline } from '@/components/portal/ui';
import { useRemote } from '@/hook/useRemote';
import { useVariantNames } from '@/hook/useVariantNames';
import type { StockTransfer } from '@/libs/api';
import { Loading } from '@/components/ui/States';

export default function TransferPage() {
  const { transferId } = useParams<{ transferId: string }>();
  const { business, branches } = usePortalAccess();
  const variantName = useVariantNames(business?.id);
  const { data, error, loading } = useRemote<StockTransfer>(business && `/businesses/${business.id}/stock-transfers/${transferId}`);
  const branchName = (id: string) => branches.find((branch) => branch.id === id)?.name ?? `Branch ${id.slice(0, 8)}`;
  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <PageHeader eyebrow="Stock transfer" title={data ? `${branchName(data.sourceBranchId)} → ${branchName(data.destinationBranchId)}` : 'Transfer'} back={{ href: '/portal/transfers', label: 'Back to transfers' }}>{data && <Badge value={data.status} />}</PageHeader>
      <Notice error={error} />
      {loading && <Loading label="Loading transfer…" />}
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
