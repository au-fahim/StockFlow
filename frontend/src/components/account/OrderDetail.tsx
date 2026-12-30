'use client';

import Link from 'next/link';
import { useRemote } from '@/hook/useRemote';
import type { CustomerOrder, OrderPayments, OrderStatus } from '@/libs/api';
import { panel } from './ui';

const text = (value: string) => value.replaceAll('_', ' ').toLowerCase().replace(/^./, (first) => first.toUpperCase());
const meaning: Record<OrderStatus, string> = {
  PENDING_BRANCH_CONFIRMATION: 'The branch still has to confirm your order.',
  CONFIRMED: 'The branch accepted your order and will prepare it soon.',
  PROCESSING: 'The branch is preparing your order.',
  READY_FOR_PICKUP: 'Your order is ready. You can collect it from the branch.',
  OUT_FOR_DELIVERY: 'Your order is on its way to you.',
  COMPLETED: 'Your order is complete.',
  REJECTED: 'The branch could not accept this order.',
  CANCELLED: 'This order was cancelled.',
  EXPIRED: 'This order expired before it was confirmed.',
  DELIVERY_FAILED: 'We could not deliver your order. Please contact us.',
};

export default function OrderDetail({ orderId }: { orderId: string }) {
  // The API has no single-order endpoint for customers, so it is picked from their latest 50.
  const orders = useRemote<CustomerOrder[]>('/me/orders');
  const payments = useRemote<OrderPayments>(`/orders/${orderId}/payments`);
  const order = orders.data?.find((item) => item.id === orderId);
  return (
    <div className="space-y-4 text-sm">
      <Link href="/dashboard/user/orders" className="font-medium underline">Back to my orders</Link>
      {orders.loading && <p role="status" className="text-muted">Loading order…</p>}
      {orders.error && <p role="alert" className={panel}>{orders.error}</p>}
      {orders.data && !order && <p className={panel}>This order was not found among your latest orders.</p>}
      {order && (
        <>
          <section className={panel}>
            <h1 className="font-display text-3xl">{order.orderNumber}</h1>
            <p className="mt-1 text-muted">Placed {new Date(order.placedAt).toLocaleString()}</p>
            <p className="mt-5 text-lg font-bold">{text(order.status)}</p>
            <p>{meaning[order.status]}</p>
            {order.returnStatus && <p className="mt-2">Return: {text(order.returnStatus)}</p>}
          </section>
          <section className={panel}>
            <h2 className="text-xl font-bold">Items</h2>
            <ul className="mt-3 divide-y divide-line">{order.items.map((item) => <li key={item.id} className="flex justify-between gap-4 py-2"><span>{item.name}</span><span>× {item.quantity}</span></li>)}</ul>
            <p className="mt-3 flex justify-between border-t border-line pt-3 text-base font-bold"><span>Total</span><span>৳{order.grandTotal}</span></p>
          </section>
          <section className={panel}>
            <h2 className="text-xl font-bold">Payment</h2>
            {payments.error && <p role="alert" className="mt-2 text-red-700">{payments.error}</p>}
            {payments.data?.items.length === 0 && <p className="mt-2 text-muted">No payment recorded.</p>}
            {payments.data?.items.map((payment) => (
              <div key={payment.id} className="mt-3">
                <p className="flex justify-between gap-4"><span>{payment.method === 'COD' ? 'Cash on delivery' : text(payment.method)} · {text(payment.status)}</span><span>৳{payment.amount}</span></p>
                {payment.refunds.map((refund) => <p key={refund.id} className="flex justify-between gap-4 text-muted"><span>Refund · {text(refund.status)}</span><span>৳{refund.amount}</span></p>)}
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
