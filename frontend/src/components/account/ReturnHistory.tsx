'use client';

import ErrorState from '@/components/shared/ErrorState';
import { Empty, Loading } from '@/components/ui/States';
import { useMyReturns } from '@/hook/return.hook';
import { panel } from './ui';

export default function ReturnHistory() {
  const returns = useMyReturns();
  return (
    <section className="mt-10">
      <h2 className="mb-4 font-display text-2xl">My returns</h2>
      {returns.isPending && <Loading label="Loading your returns…" className="py-2" />}
      {returns.isError && !returns.data && <ErrorState error={returns.error} onRetry={() => void returns.refetch()} className={panel} />}
      {returns.data?.length === 0 && <Empty className={panel}>You have not requested any returns.</Empty>}
      <ul className="space-y-3">
        {returns.data?.map((item) => (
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
