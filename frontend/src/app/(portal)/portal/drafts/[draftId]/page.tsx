'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import ApproveDraftForm from '@/components/forms/ApproveDraftForm';
import DraftContentForm from '@/components/forms/DraftContentForm';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import ReasonDialog from '@/components/portal/ReasonDialog';
import { actionClass, Badge, Card, dateTime, Details, label, PageHeader } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import { Loading } from '@/components/ui/States';
import { useBusinessCategories } from '@/hook/category.hook';
import { useDraft, useDraftJob, useRejectDraft } from '@/hook/draft.hook';
import { errorMessage } from '@/libs/api';

export default function DraftPage() {
  const { draftId } = useParams<{ draftId: string }>();
  const { membership } = usePortalAccess();
  const isAdmin = membership?.role === 'ADMIN';
  const draft = useDraft(draftId);
  const job = useDraftJob(draft.data?.jobId);
  const categories = useBusinessCategories({ activeOnly: true });
  const reject = useRejectDraft(draftId);
  const [rejecting, setRejecting] = useState(false);

  const { data } = draft;
  const editable = data?.status === 'DRAFT' || data?.status === 'REJECTED';
  const failed = [draft, categories].find((query) => query.isError && !query.data);

  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <PageHeader eyebrow="AI product draft" title={data?.title ?? 'Draft'} back={{ href: '/portal/drafts', label: 'Back to drafts' }}>{data && <Badge value={data.status} />}</PageHeader>
      {failed && <ErrorState error={failed.error} onRetry={() => void failed.refetch()} className="text-[var(--portal-danger)]" />}
      {!failed && (draft.isPending || categories.isPending) && <Loading label="Loading draft…" />}
      {data && categories.data && (
        <>
          {data.reviewNote && <p className="mb-4 rounded-xl border bg-amber-50 px-4 py-3 text-sm text-amber-900">Review note: {data.reviewNote}</p>}
          {data.productId && isAdmin && <p className="mb-4 text-sm"><Link href={`/portal/admin/catalog/${data.productId}`} className="font-semibold text-[var(--portal-green)] underline">Open the published product</Link></p>}
          <Card title="Draft content" description={editable ? 'Check everything the AI wrote before you submit it.' : 'This draft cannot be edited in its current status.'}>
            {/* Text that was not saved goes away when the status changes, so everybody sees what is reviewed. */}
            <DraftContentForm key={data.status} draft={data} categories={categories.data} editable={editable} />
          </Card>
          {data.status === 'IN_REVIEW' && isAdmin && (
            <Card title="Review" description="Approving publishes the product straight away. Every variant gets the attributes above." actions={<button type="button" className={actionClass} onClick={() => setRejecting(true)}>Reject draft</button>}>
              <ApproveDraftForm draft={data} categories={categories.data} />
            </Card>
          )}
          <Card title="AI request">
            <Details
              items={[
                ['Status', job.data ? label(job.data.status) : job.error ? errorMessage(job.error) : '—'],
                ['Model', job.data?.model],
                ['Created', dateTime(data.createdAt)],
                ['Source image', data.sourceImageUrl ? <a key="image" href={data.sourceImageUrl} target="_blank" rel="noreferrer" className="underline">Open image</a> : 'None'],
              ]}
            />
          </Card>
        </>
      )}
      {rejecting && (
        <ReasonDialog title="Reject draft" description="The author can edit the draft and submit it again." busy={reject.isPending} onClose={() => setRejecting(false)} onSubmit={(note) => reject.mutate(note, { onSuccess: () => setRejecting(false) })} />
      )}
    </div>
  );
}
