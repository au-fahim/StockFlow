'use client';

import { useState } from 'react';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import TransferRow from '@/components/portal/TransferRow';
import { label, Pager } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import SearchSelect from '@/components/ui/SearchSelect';
import { Empty, Loading } from '@/components/ui/States';
import { usePaging } from '@/hook/paging.hook';
import { useVariantNames } from '@/hook/product.hook';
import { useTransfers } from '@/hook/transfer.hook';
import type { StockTransferStatus } from '@/types/transfer.type';

const statuses: StockTransferStatus[] = ['REQUESTED', 'APPROVED', 'REJECTED', 'DISPATCHED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'DISCREPANCY', 'CANCELLED'];
const options = [{ value: '', label: 'All statuses' }, ...statuses.map((value) => ({ value, label: label(value) }))];

export default function TransferList() {
  const { selectedBranch } = usePortalAccess();
  const [status, setStatus] = useState<StockTransferStatus | undefined>();
  const { page, goTo } = usePaging(`${selectedBranch?.id} ${status}`);
  const transfers = useTransfers({ page, branchId: selectedBranch?.id, status });
  const variantName = useVariantNames({ withSku: true });
  const rows = transfers.data?.data;
  const meta = transfers.data?.meta;
  // A transfer leaves the list when its status no longer matches, which can empty the last page.
  if (meta && !transfers.isPlaceholderData && meta.totalPages > 0 && page > meta.totalPages) goTo(meta.totalPages);

  return (
    <section className="min-w-0 rounded-2xl border bg-card shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4 sm:px-6">
        <div>
          <h2 className="font-semibold text-[var(--portal-ink)]">Transfer requests</h2>
          <p className="mt-1 text-xs text-[var(--portal-muted)]">{selectedBranch?.name ?? 'All branches'}{meta && ` · ${meta.dataCount} records`}</p>
        </div>
        <label className="flex items-center gap-2 text-xs font-medium text-[var(--portal-muted)]">
          Status
          <SearchSelect value={status ?? ''} onChange={(value) => setStatus(statuses.find((item) => item === value))} className="min-w-44 rounded-lg border bg-card px-2.5 py-2 text-xs text-[var(--portal-text)]" options={options} />
        </label>
      </div>
      {transfers.isPending && <Loading label="Loading transfers…" />}
      {!rows && transfers.error && <ErrorState error={transfers.error} onRetry={() => void transfers.refetch()} className="p-5 text-[var(--portal-danger)]" />}
      {rows?.length === 0 && <Empty>{status ? 'No stock transfers match this view.' : 'No stock transfers yet. Request one to move stock between branches.'}</Empty>}
      {rows && rows.length > 0 && <div className="divide-y">{rows.map((transfer) => <TransferRow key={transfer.id} transfer={transfer} variantName={variantName} />)}</div>}
      <Pager meta={meta ?? null} onPage={goTo} />
    </section>
  );
}
