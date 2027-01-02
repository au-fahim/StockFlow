'use client';

import { useParams } from 'next/navigation';
import { useState } from 'react';
import OrderPayments from '@/components/portal/OrderPayments';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { ReceiptDialog } from '@/components/portal/Receipt';
import { actionClass, Badge, Card, DataTable, dateTime, Details, label, money, PageHeader, Timeline } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import { Loading } from '@/components/ui/States';
import { useBusinessOrder, useBusinessOrderPayments } from '@/hook/business-order.hook';
import type { BusinessOrder } from '@/types/business-order.type';
import { itemName, itemTotal, orderCustomer } from '@/utils/order';

/** The name and phone of the receiver are shown as the customer. */
const addressOf = ({ fulfillmentDetails }: BusinessOrder) =>
  Object.entries(fulfillmentDetails ?? {}).flatMap(([name, value]): [string, string][] =>
    typeof value === 'string' && value && !/(^id|Id|^recipientName|^phone)$/.test(name) ? [[label(name.replace(/([A-Z0-9])/g, ' $1')), value]] : []);

export default function OrderPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const { branches } = usePortalAccess();
  const { data, isPending, error, refetch } = useBusinessOrder(orderId);
  const payments = useBusinessOrderPayments(orderId);
  const [showReceipt, setShowReceipt] = useState(false);
  const customer = data && orderCustomer(data);

  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <PageHeader eyebrow="Order" title={data?.orderNumber ?? 'Order'} back={{ href: '/portal/orders', label: 'Back to orders' }}>
        {data && <Badge value={data.orderStatus} />}
        {data?.orderStatus === 'COMPLETED' && <button type="button" className={actionClass} onClick={() => setShowReceipt(true)}>Open receipt</button>}
      </PageHeader>
      {isPending && <Loading label="Loading order…" />}
      {!data && error && <ErrorState error={error} onRetry={() => void refetch()} className="text-[var(--portal-danger)]" />}
      {data && (
        <>
          <Card title="Summary">
            <Details
              items={[
                ['Branch', branches.find(({ id }) => id === data.branchId)?.name ?? '—'],
                ['Channel', data.source === 'POS' ? 'Point of sale' : 'Online'],
                ['Fulfillment', label(data.fulfillmentType)],
                ['Placed', dateTime(data.placedAt)],
                ['Customer', customer?.name],
                ['Mobile', customer?.phone],
                ...addressOf(data),
              ]}
            />
          </Card>
          <Card title="Items">
            <DataTable
              columns={['Product', 'SKU', 'Unit price', 'Quantity', 'Discount', 'Total']}
              empty="No items."
              rows={data.items.map((item) => ({ key: item.id, cells: [itemName(item), item.skuSnapshot, money(item.unitPrice), item.quantity, money(item.discount), money(itemTotal(item))] }))}
            />
            <div className="border-t"><Details items={[['Subtotal', money(data.subtotal)], ['Discount', money(data.discountTotal)], ['Delivery', money(data.deliveryCharge)], ['Total', <strong key="total">{money(data.grandTotal)}</strong>]]} /></div>
          </Card>
          <OrderPayments payments={payments} orderStatus={data.orderStatus} />
          <Card title="Status history"><Timeline items={data.statusHistory.map((item) => ({ id: item.id, title: label(item.toStatus), note: item.reason, at: item.createdAt }))} /></Card>
          {showReceipt && <ReceiptDialog orderId={data.id} orderNumber={data.orderNumber} onClose={() => setShowReceipt(false)} />}
        </>
      )}
    </div>
  );
}
