'use client';

import { useRemote } from '@/hook/useRemote';
import type { ReturnRequest } from '@/libs/api';
import { panel } from './ui';
import { Empty, Loading } from '@/components/ui/States';

export default function ReturnHistory() {
  const { data, error, loading } = useRemote<ReturnRequest[]>('/returns?mine=true');
  return (
    <section className="mt-10">
      <h2 className="mb-4 font-display text-2xl">My returns</h2>
      {loading && <Loading label="Loading…" className="py-2" />}
      {error && <p role="alert" className={panel}>{error}</p>}
      {data?.length === 0 && <Empty className={panel}>You have not requested any returns.</Empty>}
      <ul className="space-y-3">
        {data?.map((item) => (
          <li key={item.id} className={`${panel} text-sm`}>
            <p className="font-bold">{item.orderNumber ?? 'Order'} · {item.status.toLowerCase().replace(/^./, (first) => first.toUpperCase())}</p>
            <p>{item.items.map((line) => `${line.name ?? 'Item'} × ${line.quantity}`).join(', ')}</p>
            <p className="text-muted">{new Date(item.createdAt).toLocaleDateString()} · {item.reason}</p>
            {item.note && <p className="mt-1">Store note: {item.note}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
