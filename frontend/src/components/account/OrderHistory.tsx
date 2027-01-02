'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ShoppingBag } from 'lucide-react';
import ReturnRequestForm from '@/components/forms/ReturnRequestForm';
import ErrorState from '@/components/shared/ErrorState';
import { Empty, Loading } from '@/components/ui/States';
import { useCancelOrder, useLiveOrders, useMyOrders } from '@/hook/order.hook';
import { confirmAction } from '@/libs/confirm';
import type { CustomerOrder } from '@/types/order.type';
import { panel, small } from './ui';

export default function OrderHistory() {
  const orders = useMyOrders();
  const cancel = useCancelOrder();
  const [returning, setReturning] = useState<string | null>(null);
  useLiveOrders();

  const confirmCancel = async (order: CustomerOrder) => {
    if (await confirmAction(`Cancel order ${order.orderNumber}?`, 'Cancel order', true)) cancel.mutate(order.id);
  };

  return (
    <div className="space-y-4">
      {orders.isPending && <Loading label="Loading your orders…" className={panel} />}
      {orders.isError && !orders.data && <ErrorState error={orders.error} onRetry={() => void orders.refetch()} className={panel} />}
      {orders.data?.length === 0 && <Empty icon={ShoppingBag} className={panel}>You have no orders yet. <Link href="/shop" className="font-medium text-ink underline">Browse the shop</Link></Empty>}
      {orders.data?.map((order) => (
        <article key={order.id} className={`${panel} text-sm`}>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-48">
              <p className="font-bold"><Link href={`/dashboard/user/orders/${order.id}`} className="underline">{order.orderNumber}</Link> · ৳{order.grandTotal}</p>
              <p>{order.items.map((item) => `${item.name} × ${item.quantity}`).join(', ')}</p>
              <p className="text-muted">
                {new Date(order.placedAt).toLocaleDateString()} · {order.status.replaceAll('_', ' ')}
                {order.returnStatus && ` · Return ${order.returnStatus}`}
              </p>
            </div>
            {order.canPay && <Link href={`/dashboard/user/orders/${order.id}`} className={small}>Pay now</Link>}
            {order.canCancel && (
              <button type="button" className={small} disabled={cancel.isPending} onClick={() => void confirmCancel(order)}>
                {cancel.isPending && cancel.variables === order.id ? 'Cancelling…' : 'Cancel order'}
              </button>
            )}
            {order.canReturn && (
              <button type="button" className={small} aria-expanded={returning === order.id} onClick={() => setReturning(returning === order.id ? null : order.id)}>
                Request return
              </button>
            )}
          </div>
          {returning === order.id && order.canReturn && <ReturnRequestForm order={order} onSent={() => setReturning(null)} />}
        </article>
      ))}
    </div>
  );
}
