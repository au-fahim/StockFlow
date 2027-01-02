'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import CloudinaryImageField from '@/components/portal/CloudinaryImageField';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { Badge, Card, DataTable, dateTime, Field, inputClass, PageHeader, primaryClass, text } from '@/components/portal/ui';
import { useRemote, useSubmit } from '@/hook/useRemote';
import { api, type Category, type ProductDraft } from '@/libs/api';
import SearchSelect from '@/components/ui/SearchSelect';

export default function DraftsPage() {
  const router = useRouter();
  const { business, me, membership } = usePortalAccess();
  const drafts = useRemote<ProductDraft[]>(membership && '/product-drafts');
  const categories = useRemote<Category[]>(business && `/businesses/${business.id}/categories?status=ACTIVE`);
  const { submit, busy } = useSubmit();
  const [imageUrl, setImageUrl] = useState('');
  const [status, setStatus] = useState('');

  const generate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(
      Object.entries({ text: text(form, 'text'), imageUrl: imageUrl.trim(), categoryId: text(form, 'categoryId'), brandHint: text(form, 'brandHint'), modelHint: text(form, 'modelHint') }).filter(([, value]) => value),
    );
    void submit(async () => {
      if (!payload.text && !payload.imageUrl) throw new Error('Describe the product or add an image.');
      const { draft } = await api<{ draft: ProductDraft }>('/ai/product-onboarding', 'POST', payload);
      router.push(`/portal/drafts/${draft.id}`);
    }, 'Draft created.');
  };

  const names = new Map((categories.data ?? []).map((category) => [category.id, category.name]));
  const canUpload = membership?.role === 'ADMIN' || membership?.role === 'MANAGER';
  // Only Admins can open a draft made by someone else.
  const canOpen = (draft: ProductDraft) => membership?.role === 'ADMIN' || draft.requestedByUserId === me?.userId;
  return (
    <div className="mx-auto w-full max-w-[1440px]">
      <PageHeader eyebrow="Catalog" title="AI product drafts" description="Describe a product or add a photo to get a draft. An Admin adds the price and SKU and approves it before it goes on sale." />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card
          title="Drafts"
          description="Latest 100"
          className="h-fit"
          actions={<select aria-label="Filter by status" value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-lg border bg-card px-2.5 py-2 text-xs"><option value="">All statuses</option><option value="DRAFT">Draft</option><option value="IN_REVIEW">In review</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option></select>}
        >
          <DataTable
            columns={['Product', 'Suggested category', 'Created', 'Status']}
            loading={drafts.loading}
            error={drafts.error}
            empty="No drafts here yet."
            rows={(drafts.data ?? []).filter((draft) => !status || draft.status === status).map((draft) => ({
              key: draft.id,
              cells: [
                canOpen(draft) ? <Link key="title" href={`/portal/drafts/${draft.id}`} className="font-semibold text-[var(--portal-ink)] hover:underline">{draft.title}</Link> : draft.title,
                (draft.suggestedCategoryId && names.get(draft.suggestedCategoryId)) || '—',
                dateTime(draft.createdAt),
                <Badge key="status" value={draft.status} />,
              ],
            }))}
          />
        </Card>
        <Card title="Create a draft" className="h-fit">
          <form onSubmit={generate} className="space-y-4 p-5">
            <Field label="Product notes"><textarea name="text" rows={4} maxLength={2000} placeholder="Name, material, size, what is in the box…" className={inputClass} /></Field>
            {canUpload && business ? <CloudinaryImageField businessId={business.id} label="Product image (optional)" value={imageUrl} onChange={setImageUrl} /> : <Field label="Image URL (optional)"><input type="url" value={imageUrl} onChange={(event) => setImageUrl(event.target.value)} placeholder="https://…" className={inputClass} /></Field>}
            <Field label="Category (optional)"><SearchSelect name="categoryId" className={inputClass} options={[{ value: '', label: 'Let AI suggest one' }, ...(categories.data ?? []).map((category) => ({ value: category.id, label: category.name }))]} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Brand"><input name="brandHint" maxLength={120} className={inputClass} /></Field>
              <Field label="Model"><input name="modelHint" maxLength={120} className={inputClass} /></Field>
            </div>
            <button type="submit" className={`${primaryClass} w-full`} disabled={busy}>{busy ? 'Creating draft, up to 30 seconds…' : 'Create draft'}</button>
          </form>
        </Card>
      </div>
    </div>
  );
}
