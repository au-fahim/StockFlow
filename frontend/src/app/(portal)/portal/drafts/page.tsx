'use client';

import Link from 'next/link';
import { useState } from 'react';
import GenerateDraftForm from '@/components/forms/GenerateDraftForm';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { Badge, Card, DataTable, dateTime, PageHeader, Pager, tableState } from '@/components/portal/ui';
import { useBusinessCategories } from '@/hook/category.hook';
import { useDrafts } from '@/hook/draft.hook';
import { useExistingPage, usePaging } from '@/hook/paging.hook';
import type { DraftStatus, ProductDraft } from '@/types/draft.type';

export default function DraftsPage() {
  const { me, membership } = usePortalAccess();
  const categories = useBusinessCategories({ activeOnly: true });
  const [status, setStatus] = useState<DraftStatus | ''>('');
  const paging = usePaging(status);
  const drafts = useDrafts({ page: paging.page, status: status || undefined });
  useExistingPage(drafts, paging);

  const names = new Map(categories.data?.map(({ id, name }) => [id, name]));
  // Only Admins can open a draft made by someone else.
  const canOpen = (draft: ProductDraft) => membership?.role === 'ADMIN' || draft.requestedByUserId === me?.userId;

  return (
    <div className="mx-auto w-full max-w-[1440px]">
      <PageHeader eyebrow="Catalog" title="AI product drafts" description="Describe a product or add a photo to get a draft. An Admin adds the price and SKU and approves it before it goes on sale." />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card
          title="Drafts"
          description="Newest first"
          className="h-fit"
          actions={
            <select aria-label="Filter by status" value={status} onChange={(event) => setStatus(event.target.value as typeof status)} className="rounded-lg border bg-card px-2.5 py-2 text-xs">
              <option value="">All statuses</option><option value="DRAFT">Draft</option><option value="IN_REVIEW">In review</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option>
            </select>
          }
        >
          <DataTable
            {...tableState(drafts)}
            columns={['Product', 'Suggested category', 'Created', 'Status']}
            empty={status ? 'No drafts with this status.' : 'No drafts yet. Create one with the form on this page.'}
            rows={(drafts.data?.data ?? []).map((draft) => ({
              key: draft.id,
              cells: [
                canOpen(draft) ? <Link key="title" href={`/portal/drafts/${draft.id}`} className="font-semibold text-[var(--portal-ink)] hover:underline">{draft.title}</Link> : draft.title,
                (draft.suggestedCategoryId && names.get(draft.suggestedCategoryId)) || '—',
                dateTime(draft.createdAt),
                <Badge key="status" value={draft.status} />,
              ],
            }))}
          />
          <Pager meta={drafts.data?.meta ?? null} onPage={paging.goTo} />
        </Card>
        <Card title="Create a draft" className="h-fit">
          <GenerateDraftForm categories={categories.data ?? []} canUpload={membership?.role === 'ADMIN' || membership?.role === 'MANAGER'} />
        </Card>
      </div>
    </div>
  );
}
