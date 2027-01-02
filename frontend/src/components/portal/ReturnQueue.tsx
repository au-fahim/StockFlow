'use client';

import { RotateCcw } from 'lucide-react';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import QueueCard from '@/components/portal/QueueCard';
import ReturnRow from '@/components/portal/ReturnRow';
import { Pager } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import { Empty, Loading } from '@/components/ui/States';
import { useBusinessReturns } from '@/hook/business-return.hook';
import { usePaging } from '@/hook/paging.hook';
import { pageOf } from '@/utils/pages';

const PAGE_SIZE = 20;

export default function ReturnQueue() {
  const { branches, membership } = usePortalAccess();
  const { data, isPending, error, refetch } = useBusinessReturns();
  const { page, goTo } = usePaging();
  const visible = data?.filter(({ branchId }) => membership?.role === 'ADMIN' || branches.some(({ id }) => id === branchId));
  const shown = visible && pageOf(visible, page, PAGE_SIZE);

  return (
    <QueueCard icon={RotateCcw} title="Return queue" description="Requests are limited to your business and assigned branch scope.">
      {isPending && <Loading label="Loading returns…" />}
      {!data && error && <ErrorState error={error} onRetry={() => void refetch()} className="p-5 text-[var(--portal-danger)]" />}
      {shown?.data.length === 0 && <Empty>No return requests found.</Empty>}
      {shown && shown.data.length > 0 && <div className="divide-y">{shown.data.map((request) => <ReturnRow key={request.id} request={request} />)}</div>}
      <Pager meta={shown?.meta ?? null} onPage={goTo} />
    </QueueCard>
  );
}
