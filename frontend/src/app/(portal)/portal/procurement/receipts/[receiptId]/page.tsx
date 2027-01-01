'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Badge, Card, DataTable, dateTime, Details, PageHeader } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import { Loading } from '@/components/ui/States';
import { useGoodsReceipt } from '@/hook/procurement.hook';

export default function GoodsReceiptPage() {
  const { receiptId } = useParams<{ receiptId: string }>();
  const { data, isPending, error, refetch } = useGoodsReceipt(receiptId);

  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <PageHeader eyebrow="Goods receipt" title={data ? `Received at ${data.branch.name}` : 'Goods receipt'} back={{ href: '/portal/procurement', label: 'Back to procurement' }}>{data && <Badge value={data.status} />}</PageHeader>
      {isPending && <Loading label="Loading receipt…" />}
      {!data && error && <ErrorState error={error} onRetry={() => void refetch()} className="text-[var(--portal-danger)]" />}
      {data && (
        <>
          <Card title="Summary"><Details items={[['Created', dateTime(data.createdAt)], ['Purchase order', <Link key="order" href={`/portal/procurement/orders/${data.purchaseOrderId}`} className="underline">Open purchase order</Link>], ['Discrepancy', data.discrepancyReason ?? 'None reported']]} /></Card>
          <Card title="Items">
            <DataTable columns={['Product', 'Expected', 'Received', 'Accepted', 'Damaged', 'Note']} empty="No items." rows={data.items.map((item) => ({ key: item.id, cells: [`${item.variant.product.name} · ${item.variant.variantName}`, item.expectedQty, item.receivedQty, item.acceptedQty, item.damagedQty, item.reason ?? '—'] }))} />
          </Card>
        </>
      )}
    </div>
  );
}
