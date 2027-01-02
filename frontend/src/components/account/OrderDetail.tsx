'use client';

import Link from 'next/link';
import ErrorState from '@/components/shared/ErrorState';
import { Loading } from '@/components/ui/States';
import { useLiveOrders, useMyOrder, useOrderPayments } from '@/hook/order.hook';
import { usePaymentReturn } from '@/hook/payment.hook';
import type { CustomerOrder, OrderStatus } from '@/types/order.type';
import type { Payment } from '@/types/payment.type';
import PayOnline, { providerInfo } from './PayOnline';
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

const payMethod = ({ method, provider }: Payment) => {
  if (method === 'COD') return 'Cash on delivery';
  return provider ? providerInfo[provider].label : text(method);
};

interface PaymentPanelProps {
  order: CustomerOrder;
  payments: ReturnType<typeof useOrderPayments>;
  checking: boolean;
}

function PaymentPanel({ order, payments, checking }: PaymentPanelProps) {
  return (
    <section className={panel}>
      <h2 className="text-xl font-bold">Payment</h2>
      {payments.isPending && <Loading label="Loading payments…" rows={1} className="mt-3" />}
      {payments.isError && !payments.data && <ErrorState error={payments.error} onRetry={() => void payments.refetch()} className="mt-2" />}
      {payments.data?.items.length === 0 && <p className="mt-2 text-muted">No payment recorded.</p>}
      {payments.data?.items.map((payment) => (
        <div key={payment.id} className="mt-3">
          <p className="flex justify-between gap-4"><span>{payMethod(payment)} · {text(payment.status)}</span><span>৳{payment.amount}</span></p>
          {payment.refunds.map((refund) => <p key={refund.id} className="flex justify-between gap-4 text-muted"><span>Refund · {text(refund.status)}</span><span>৳{refund.amount}</span></p>)}
        </div>
      ))}
      {checking ? <p role="status" className="mt-4 text-muted">Checking your payment…</p> : order.canPay && <PayOnline orderId={order.id} />}
    </section>
  );
}

export default function OrderDetail({ orderId }: { orderId: string }) {
  const { data: order, error, isPending, refetch } = useMyOrder(orderId);
  const payments = useOrderPayments(orderId);
  const checking = usePaymentReturn(orderId);
  useLiveOrders();

  return (
    <div className="space-y-4 text-sm">
      <Link href="/dashboard/user/orders" className="inline-flex min-h-11 items-center font-medium underline">Back to my orders</Link>
      {isPending && <Loading label="Loading order…" className="py-2" />}
      {error && order === undefined && <ErrorState error={error} onRetry={() => void refetch()} className={panel} />}
      {order === null && <p className={panel}>This order was not found among your latest orders.</p>}
      {order && (
        <>
          <section className={panel}>
            <h1 className="font-display text-3xl">{order.orderNumber}</h1>
            <p className="mt-1 text-muted">Placed {new Date(order.placedAt).toLocaleString()}</p>
            <p className="mt-5 text-lg font-bold">{text(order.status)}</p>
            <p>{order.canPay ? 'Pay to send this order to the branch. Unpaid orders close after about 30 minutes.' : meaning[order.status]}</p>
            {order.returnStatus && <p className="mt-2">Return: {text(order.returnStatus)}</p>}
          </section>
          <section className={panel}>
            <h2 className="text-xl font-bold">Items</h2>
            <ul className="mt-3 divide-y divide-line">{order.items.map((item) => <li key={item.id} className="flex justify-between gap-4 py-2"><span>{item.name}</span><span>× {item.quantity}</span></li>)}</ul>
            <p className="mt-3 flex justify-between border-t border-line pt-3 text-base font-bold"><span>Total</span><span>৳{order.grandTotal}</span></p>
          </section>
          <PaymentPanel order={order} payments={payments} checking={checking} />
        </>
      )}
    </div>
  );
}
