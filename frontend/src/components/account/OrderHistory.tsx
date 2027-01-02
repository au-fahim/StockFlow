'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ShoppingBag } from 'lucide-react';
import { api } from '@/libs/api';
import { ORDER_EVENTS, onLive } from '@/libs/live';
import { useAction, useData } from '@/hook/useApi';
import { field, panel, small } from './ui';
import { Empty, Loading } from '@/components/ui/States';

interface Order {
  id: string;
  orderNumber: string;
  status: string;
  grandTotal: string;
  placedAt: string;
  returnStatus: string | null;
  canPay: boolean;
  canCancel: boolean;
  canReturn: boolean;
  items: { id: string; name: string; quantity: number; returnable: number }[];
}

export default function OrderHistory() {
  const { data, error, load } = useData<Order[]>('/me/orders');
  const { run, busy } = useAction(load);
  useEffect(() => onLive(ORDER_EVENTS, load), [load]);
  const [returning, setReturning] = useState<string | null>(null);

  const submitReturn = (order: Order) => (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const items = order.items
      .map((i) => ({ orderItemId: i.id, quantity: Number(form.get(i.id) ?? 0) }))
      .filter((i) => i.quantity > 0);
    run(async () => {
      if (!items.length) throw new Error('Choose at least one item');
      await api('/returns', 'POST', { orderId: order.id, reason: form.get('reason'), items });
      setReturning(null);
    }, 'Return requested');
  };

  return (
    <div className="space-y-4">
      {error && <p role="alert" className={panel}>{error}</p>}
      {!data && !error && <Loading label="Loading your orders…" className={panel} />}
      {data?.length === 0 && <Empty icon={ShoppingBag} className={panel}>You have no orders yet. <Link href="/shop" className="font-medium text-ink underline">Browse the shop</Link></Empty>}
      {data?.map((o) => (
        <article key={o.id} className={`${panel} text-sm`}>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-48">
              <p className="font-bold"><Link href={`/dashboard/user/orders/${o.id}`} className="underline">{o.orderNumber}</Link> · ৳{o.grandTotal}</p>
              <p>{o.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')}</p>
              <p className="text-muted">
                {new Date(o.placedAt).toLocaleDateString()} · {o.status.replaceAll('_', ' ')}
                {o.returnStatus && ` · Return ${o.returnStatus}`}
              </p>
            </div>
            {o.canPay && <Link href={`/dashboard/user/orders/${o.id}`} className={small}>Pay now</Link>}
            {o.canCancel && (
              <button type="button" className={small} disabled={busy} onClick={() => run(() => api(`/me/orders/${o.id}/cancel`, 'POST'), 'Order cancelled')}>
                Cancel order
              </button>
            )}
            {o.canReturn && (
              <button type="button" className={small} onClick={() => setReturning(returning === o.id ? null : o.id)}>
                Request return
              </button>
            )}
          </div>
          {returning === o.id && o.canReturn && (
            <form onSubmit={submitReturn(o)} className="mt-4 space-y-3 border-t border-line pt-4">
              {o.items.filter((i) => i.returnable > 0).map((i) => (
                <label key={i.id} className="flex items-center gap-3">
                  <span className="flex-1">{i.name}</span>
                  <input name={i.id} type="number" min={0} max={i.returnable} defaultValue={i.returnable} className={`${field} !w-24`} />
                </label>
              ))}
              <input name="reason" className={field} placeholder="Why are you returning it?" aria-label="Reason" required minLength={5} maxLength={300} />
              <button type="submit" className="btn btn-primary" disabled={busy}>Send request</button>
            </form>
          )}
        </article>
      ))}
    </div>
  );
}
