'use client';

import { RotateCcw } from 'lucide-react';
import QueueCard from '@/components/portal/QueueCard';
import ReturnRow from '@/components/portal/ReturnRow';
import { Pager } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import { Empty, Loading } from '@/components/ui/States';
import { useBusinessReturns } from '@/hook/business-return.hook';
import { useExistingPage, usePaging } from '@/hook/paging.hook';

export default function ReturnQueue() {
  const paging = usePaging();
  const returns = useBusinessReturns(paging.page);
  const { data, isPending, error, refetch } = returns;
  useExistingPage(returns, paging);

  return (
    <QueueCard icon={RotateCcw} title="Return queue" description="Requests are limited to your business and assigned branch scope.">
      {isPending && <Loading label="Loading returns…" />}
      {!data && error && <ErrorState error={error} onRetry={() => void refetch()} className="p-5 text-[var(--portal-danger)]" />}
      {data?.data.length === 0 && <Empty>No return requests found.</Empty>}
      {data && data.data.length > 0 && <div className="divide-y">{data.data.map((request) => <ReturnRow key={request.id} request={request} />)}</div>}
      <Pager meta={data?.meta ?? null} onPage={paging.goTo} />
    </QueueCard>
  );
}
