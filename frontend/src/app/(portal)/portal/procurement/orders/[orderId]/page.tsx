'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import PurchaseOrderForm from '@/components/forms/PurchaseOrderForm';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { actionClass, Badge, Card, DataTable, dateTime, Details, Modal, money, PageHeader } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import { Loading } from '@/components/ui/States';
import { useApprovePurchaseOrder, useCancelPurchaseOrder, usePurchaseOrder } from '@/hook/procurement.hook';
import { confirmAction } from '@/libs/confirm';

export default function PurchaseOrderPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const { branches, membership } = usePortalAccess();
  const isAdmin = membership?.role === 'ADMIN';
  const { data, isPending, error, refetch } = usePurchaseOrder(orderId);
  const approve = useApprovePurchaseOrder();
  const cancel = useCancelPurchaseOrder();
  const [editing, setEditing] = useState(false);
  const saving = approve.isPending || cancel.isPending;

  const confirmCancel = async () => {
    if (await confirmAction('Cancel this purchase order?', 'Cancel order', true)) cancel.mutate(orderId);
  };

  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <PageHeader eyebrow="Purchase order" title={data ? data.supplier.name : 'Purchase order'} back={{ href: '/portal/procurement', label: 'Back to procurement' }}>
        {data && <Badge value={data.status} />}
        {isAdmin && data?.status === 'DRAFT' && (
          <>
            <button type="button" className={actionClass} disabled={saving} onClick={() => setEditing(true)}>Edit</button>
            <button type="button" className={actionClass} disabled={saving} onClick={() => approve.mutate(orderId)}>Approve</button>
            <button type="button" className={actionClass} disabled={saving} onClick={() => void confirmCancel()}>Cancel order</button>
          </>
        )}
      </PageHeader>
      {isPending && <Loading label="Loading purchase order…" />}
      {!data && error && <ErrorState error={error} onRetry={() => void refetch()} className="text-[var(--portal-danger)]" />}
      {data && (
        <>
          <Card title="Summary"><Details items={[['Supplier', isAdmin ? <Link key="supplier" href={`/portal/procurement/suppliers/${data.supplierId}`} className="underline">{data.supplier.name}</Link> : data.supplier.name], ['Deliver to', data.destinationBranch.name], ['Created', dateTime(data.createdAt)], ['Total', money(data.items.reduce((sum, item) => sum + Number(item.unitCost) * item.quantity, 0))], ['Notes', data.notes]]} /></Card>
          <Card title="Items">
            <DataTable columns={['Product', 'SKU', 'Quantity', 'Unit cost', 'Total']} empty="No items." rows={data.items.map((item) => ({ key: item.id, cells: [`${item.variant.product.name} · ${item.variant.variantName}`, item.variant.product.sku, item.quantity, money(item.unitCost), money(Number(item.unitCost) * item.quantity)] }))} />
          </Card>
          <Card title="Goods receipts">
            <DataTable columns={['Created', 'Status']} empty="Nothing received yet." rows={data.goodsReceipts.map((receipt) => ({ key: receipt.id, cells: [<Link key="link" href={`/portal/procurement/receipts/${receipt.id}`} className="font-semibold text-[var(--portal-ink)] hover:underline">{dateTime(receipt.createdAt)}</Link>, <Badge key="status" value={receipt.status} />] }))} />
          </Card>
          {editing && (
            <Modal title="Edit draft purchase order" keepOpen onClose={() => setEditing(false)}>
              <PurchaseOrderForm order={data} branches={branches} onSaved={() => setEditing(false)} />
            </Modal>
          )}
        </>
      )}
    </div>
  );
}
