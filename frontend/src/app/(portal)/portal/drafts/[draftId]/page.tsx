'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import ReasonDialog from '@/components/portal/ReasonDialog';
import { actionClass, Badge, Card, dateTime, Details, Field, inputClass, label, Notice, PageHeader, primaryClass, secondaryClass, text } from '@/components/portal/ui';
import { useRemote, useSubmit } from '@/hook/useRemote';
import { api, type Category, type ProductDraft } from '@/libs/api';
import { formatAttributes, parseAttributes } from '@/utils/attributes';
import { confirmAction } from '@/libs/confirm';
import SearchSelect from '@/components/ui/SearchSelect';
import { Loading } from '@/components/ui/States';

type Job = { id: string; status: string; model: string; errorCode: string | null; createdAt: string; completedAt: string | null };

export default function DraftPage() {
  const { draftId } = useParams<{ draftId: string }>();
  const { business, membership } = usePortalAccess();
  const isAdmin = membership?.role === 'ADMIN';
  const path = `/product-drafts/${draftId}`;
  const draft = useRemote<ProductDraft>(membership && path);
  const job = useRemote<Job>(draft.data && `/ai/product-onboarding/${draft.data.jobId}`);
  const categories = useRemote<Category[]>(business && `/businesses/${business.id}/categories?status=ACTIVE`);
  const { submit, busy } = useSubmit();
  const [rejecting, setRejecting] = useState(false);
  const [rows, setRows] = useState([0]);

  const run = async (action: () => Promise<unknown>, success: string) => {
    const done = await submit(action, success);
    if (done) draft.reload();
    return done;
  };
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(
      () => api(path, 'PATCH', {
        title: text(form, 'title'),
        description: text(form, 'description') || null,
        categoryId: text(form, 'categoryId') || null,
        attributes: parseAttributes(text(form, 'attributes'), data?.attributes),
        tags: text(form, 'tags').split(',').map((tag) => tag.trim()).filter(Boolean),
        seoTitle: text(form, 'seoTitle') || null,
        seoDescription: text(form, 'seoDescription') || null,
      }),
      'Draft saved.',
    );
  };
  const approve = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const note = text(form, 'note');
    void run(
      () => api(`${path}/approve`, 'POST', {
        sku: text(form, 'sku'),
        categoryId: text(form, 'categoryId'),
        ...(note ? { note } : {}),
        variants: rows.map((row) => {
          const cost = text(form, `cost-${row}`);
          return { variantName: text(form, `name-${row}`), basePrice: Number(form.get(`price-${row}`)), barcode: text(form, `barcode-${row}`) || null, costPrice: cost ? Number(cost) : null, attributes: data?.attributes ?? null };
        }),
      }),
      'Approved. The product is now published; make it available at a branch to sell it.',
    );
  };

  const data = draft.data;
  const editable = data?.status === 'DRAFT' || data?.status === 'REJECTED';
  const options = (categories.data ?? []).map((category) => ({ value: category.id, label: category.name }));
  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <PageHeader eyebrow="AI product draft" title={data?.title ?? 'Draft'} back={{ href: '/portal/drafts', label: 'Back to drafts' }}>{data && <Badge value={data.status} />}</PageHeader>
      <Notice error={draft.error} />
      {draft.loading && <Loading label="Loading draft…" />}
      {data && (
        <>
          {data.reviewNote && <p className="mb-4 rounded-xl border bg-amber-50 px-4 py-3 text-sm text-amber-900">Review note: {data.reviewNote}</p>}
          {data.productId && isAdmin && <p className="mb-4 text-sm"><Link href={`/portal/admin/catalog/${data.productId}`} className="font-semibold text-[var(--portal-green)] underline">Open the published product</Link></p>}
          <Card title="Draft content" description={editable ? 'Check everything the AI wrote before you submit it.' : 'This draft cannot be edited in its current status.'}>
            <form key={`${data.id}${data.status}${categories.data ? 1 : 0}`} onSubmit={save} className="p-5">
              <fieldset disabled={!editable} className="grid gap-4 sm:grid-cols-2">
                <Field label="Title"><input name="title" required maxLength={160} defaultValue={data.title} className={inputClass} /></Field>
                <Field label="Category"><SearchSelect name="categoryId" defaultValue={data.suggestedCategoryId ?? ''} className={inputClass} options={[{ value: '', label: 'Not chosen' }, ...options]} /></Field>
                <Field label="Description" className="sm:col-span-2"><textarea name="description" rows={5} maxLength={10000} defaultValue={data.description ?? ''} className={inputClass} /></Field>
                <Field label="Attributes, one per line, such as Colour: Blue"><textarea name="attributes" rows={4} defaultValue={formatAttributes(data.attributes, '\n')} className={inputClass} /></Field>
                <Field label="Tags, separated by commas"><textarea name="tags" rows={4} defaultValue={data.tags.join(', ')} className={inputClass} /></Field>
                <Field label="Search title"><input name="seoTitle" maxLength={160} defaultValue={data.seoTitle ?? ''} className={inputClass} /></Field>
                <Field label="Search description"><input name="seoDescription" maxLength={320} defaultValue={data.seoDescription ?? ''} className={inputClass} /></Field>
              </fieldset>
              {editable && (
                <div className="mt-5 flex flex-wrap gap-2">
                  <button type="submit" className={primaryClass} disabled={busy}>Save draft</button>
                  <button type="button" className={secondaryClass} disabled={busy} onClick={() => { void confirmAction('Submit the last saved version for Admin review?', 'Submit', false).then((yes) => { if (yes) void run(() => api(`${path}/submit-for-review`, 'POST'), 'Submitted for review.'); }); }}>Submit for review</button>
                </div>
              )}
            </form>
          </Card>
          {data.status === 'IN_REVIEW' && isAdmin && (
            <Card title="Review" description="Approving publishes the product straight away. Every variant gets the attributes above." actions={<button type="button" className={actionClass} onClick={() => setRejecting(true)}>Reject draft</button>}>
              <form onSubmit={approve} className="space-y-4 p-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="SKU"><input name="sku" required maxLength={100} className={inputClass} /></Field>
                  <Field label="Category"><SearchSelect key={categories.data ? 'ready' : 'loading'} name="categoryId" required defaultValue={data.suggestedCategoryId ?? ''} placeholder="Choose a category" className={inputClass} options={options} /></Field>
                </div>
                {rows.map((row, index) => (
                  <fieldset key={row} className="grid gap-3 rounded-xl border p-4 sm:grid-cols-4">
                    <Field label="Variant"><input name={`name-${row}`} required maxLength={160} defaultValue={index === 0 ? 'Standard' : ''} className={inputClass} /></Field>
                    <Field label="Price"><input name={`price-${row}`} type="number" required min={0} step="0.01" className={inputClass} /></Field>
                    <Field label="Cost (optional)"><input name={`cost-${row}`} type="number" min={0} step="0.01" className={inputClass} /></Field>
                    <Field label="Barcode (optional)"><input name={`barcode-${row}`} maxLength={100} className={inputClass} /></Field>
                    {rows.length > 1 && <button type="button" className={`${actionClass} w-fit`} onClick={() => setRows(rows.filter((item) => item !== row))}>Remove variant</button>}
                  </fieldset>
                ))}
                <button type="button" className={actionClass} onClick={() => setRows([...rows, Math.max(...rows) + 1])}>Add another variant</button>
                <Field label="Note (optional)"><input name="note" maxLength={1000} className={inputClass} /></Field>
                <button type="submit" className={primaryClass} disabled={busy}>{busy ? 'Publishing…' : 'Approve and publish'}</button>
              </form>
            </Card>
          )}
          <Card title="AI request"><Details items={[['Status', job.data ? label(job.data.status) : job.error || '—'], ['Model', job.data?.model], ['Created', dateTime(data.createdAt)], ['Source image', data.sourceImageUrl ? <a key="image" href={data.sourceImageUrl} target="_blank" rel="noreferrer" className="underline">Open image</a> : 'None']]} /></Card>
        </>
      )}
      {rejecting && <ReasonDialog title="Reject draft" description="The author can edit the draft and submit it again." busy={busy} onClose={() => setRejecting(false)} onSubmit={(note) => void run(() => api(`${path}/reject`, 'POST', { note }), 'Draft rejected.').then((done) => { if (done) setRejecting(false); })} />}
    </div>
  );
}
