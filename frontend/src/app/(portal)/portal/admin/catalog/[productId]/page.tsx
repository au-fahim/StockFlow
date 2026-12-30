'use client';

import { useParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import CloudinaryImageField from '@/components/portal/CloudinaryImageField';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { actionClass, Badge, Card, DataTable, Field, inputClass, Modal, money, Notice, PageHeader, primaryClass, text } from '@/components/portal/ui';
import { useRemote, useSubmit } from '@/hook/useRemote';
import { api, type Category, type Product, type ProductVariant } from '@/libs/api';
import { formatAttributes, parseAttributes } from '@/utils/attributes';
import { confirmAction } from '@/libs/confirm';
import SearchSelect from '@/components/ui/SearchSelect';
import { Empty, Loading } from '@/components/ui/States';

export default function ProductDetailPage() {
  const { productId } = useParams<{ productId: string }>();
  const { business } = usePortalAccess();
  const path = business ? `/products/${business.id}/${productId}` : null;
  const product = useRemote<Product>(path);
  const variants = useRemote<ProductVariant[]>(path && `${path}/variants`);
  const categories = useRemote<Category[]>(business && `/businesses/${business.id}/categories`);
  const { submit, busy } = useSubmit();
  const [editing, setEditing] = useState<ProductVariant | 'new' | null>(null);
  const [imageUrl, setImageUrl] = useState('');

  const run = async (action: () => Promise<unknown>, success: string) => {
    const done = await submit(action, success);
    if (done) {
      product.reload();
      variants.reload();
    }
    return done;
  };
  const saveProduct = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const categoryId = text(form, 'categoryId');
    // The API accepts only active categories, so a product in an inactive one is saved without sending it.
    void run(() => api(path!, 'PATCH', { name: text(form, 'name'), sku: text(form, 'sku'), ...(categoryId !== data?.categoryId ? { categoryId } : {}), description: text(form, 'description') || null }), 'Product saved.');
  };
  const saveVariant = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const cost = text(form, 'costPrice');
    const done = await run(() => {
      const payload = {
        variantName: text(form, 'variantName'),
        basePrice: Number(form.get('basePrice')),
        costPrice: cost ? Number(cost) : null,
        barcode: text(form, 'barcode') || null,
        attributes: parseAttributes(text(form, 'attributes'), variant?.attributes),
      };
      return editing === 'new' ? api(`${path}/variants`, 'POST', payload) : api(`${path}/variants/${(editing as ProductVariant).id}`, 'PATCH', payload);
    }, 'Variant saved.');
    if (done) setEditing(null);
  };

  const data = product.data;
  const images = [...(data?.images ?? [])].sort((left, right) => left.sortOrder - right.sortOrder);
  const moveImage = (index: number, step: number) => {
    const order = [...images];
    [order[index], order[index + step]] = [order[index + step], order[index]];
    void run(async () => {
      for (const [position, image] of order.entries()) if (image.sortOrder !== position) await api(`${path}/images/${image.id}`, 'PATCH', { sortOrder: position });
    }, 'Image order saved.');
  };
  const archived = data?.status === 'ARCHIVED';
  const variant = editing && editing !== 'new' ? editing : null;

  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <PageHeader eyebrow="Catalog" title={data?.name ?? 'Product'} back={{ href: '/portal/admin/catalog', label: 'Back to catalog' }}>
        {data && <Badge value={data.status} />}
        {data && !archived && <button type="button" className={actionClass} disabled={busy} onClick={() => void run(() => api(path!, 'PATCH', { status: data.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED' }), 'Product status updated.')}>{data.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}</button>}
      </PageHeader>
      <Notice error={product.error} />
      {product.loading && <Loading label="Loading product…" />}
      {data && (
        <>
          <Card title="Details">
            <form key={`${data.name}${data.sku}${data.categoryId}`} onSubmit={saveProduct} className="grid gap-4 p-5 sm:grid-cols-2">
              <Field label="Name"><input name="name" required maxLength={160} defaultValue={data.name} disabled={archived} className={inputClass} /></Field>
              <Field label="SKU"><input name="sku" required maxLength={100} defaultValue={data.sku} disabled={archived} className={inputClass} /></Field>
              <Field label="Category">
                <SearchSelect key={categories.data ? 'ready' : 'loading'} name="categoryId" required defaultValue={data.categoryId} disabled={archived} className={inputClass} options={(categories.data ?? [{ ...data.category, status: 'ACTIVE' as const }]).filter((item) => item.status === 'ACTIVE' || item.id === data.categoryId).map((item) => ({ value: item.id, label: item.name }))} />
              </Field>
              <Field label="Description" className="sm:col-span-2"><textarea name="description" rows={4} maxLength={10000} defaultValue={data.description ?? ''} disabled={archived} className={inputClass} /></Field>
              {!archived && <div className="sm:col-span-2"><button type="submit" className={primaryClass} disabled={busy}>Save product</button></div>}
            </form>
          </Card>
          <Card title="Variants" description="Each variant has its own price, barcode and stock." actions={!archived && <button type="button" className={actionClass} onClick={() => setEditing('new')}>Add variant</button>}>
            <DataTable
              columns={['Variant', 'Attributes', 'Barcode', 'Price', 'Cost', 'Status', 'Actions']}
              loading={variants.loading}
              error={variants.error}
              empty="No variants."
              rows={(variants.data ?? []).map((item) => ({
                key: item.id,
                cells: [
                  <span key="name" className="font-semibold">{item.variantName}</span>,
                  formatAttributes(item.attributes) || '—',
                  item.barcode ?? '—',
                  money(item.basePrice),
                  item.costPrice === null ? '—' : money(item.costPrice),
                  <Badge key="status" value={item.status} />,
                  archived || item.status !== 'ACTIVE' ? '—' : (
                    <div key="actions" className="flex gap-1.5">
                      <button type="button" className={actionClass} onClick={() => setEditing(item)}>Edit</button>
                      <button type="button" className={actionClass} disabled={busy} onClick={() => { void confirmAction(`Archive the variant “${item.variantName}”? It can no longer be sold.`, 'Archive', true).then((yes) => { if (yes) void run(() => api(`${path}/variants/${item.id}`, 'DELETE'), 'Variant archived.'); }); }}>Archive</button>
                    </div>
                  ),
                ],
              }))}
            />
          </Card>
          <Card title="Images" description="The first image is used across the store.">
            {images.length === 0 && <Empty>No images yet.</Empty>}
            <ul className="divide-y">
              {images.map((image, index) => (
                <li key={image.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  {/* eslint-disable-next-line @next/next/no-img-element -- product images can come from any host */}
                  <img src={image.url} alt="" className="size-14 rounded-lg border object-contain" />
                  <a href={image.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-sm text-[var(--portal-green)] underline">{image.url}</a>
                  {!archived && (
                    <div className="flex gap-1.5">
                      <button type="button" className={actionClass} disabled={busy || index === 0} onClick={() => moveImage(index, -1)}>Move up</button>
                      <button type="button" className={actionClass} disabled={busy || index === images.length - 1} onClick={() => moveImage(index, 1)}>Move down</button>
                      <button type="button" className={actionClass} disabled={busy} onClick={() => { void confirmAction('Remove this image?', 'Remove', true).then((yes) => { if (yes) void run(() => api(`${path}/images/${image.id}`, 'DELETE'), 'Image removed.'); }); }}>Remove</button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {!archived && business && (
              <div className="space-y-3 border-t p-5">
                <CloudinaryImageField businessId={business.id} label="Add an image" value={imageUrl} onChange={setImageUrl} />
                <button type="button" className={primaryClass} disabled={busy || !imageUrl.trim()} onClick={() => void run(() => api(`${path}/images`, 'POST', { url: imageUrl.trim(), sortOrder: images.length ? images[images.length - 1].sortOrder + 1 : 0 }), 'Image added.').then((done) => { if (done) setImageUrl(''); })}>Save image</button>
              </div>
            )}
          </Card>
        </>
      )}
      {editing && (
        <Modal title={variant ? 'Edit variant' : 'Add variant'} onClose={() => setEditing(null)}>
          <form onSubmit={(event) => void saveVariant(event)} className="grid gap-4 sm:grid-cols-2">
            <Field label="Name"><input name="variantName" required maxLength={160} defaultValue={variant?.variantName} className={inputClass} /></Field>
            <Field label="Barcode"><input name="barcode" maxLength={100} defaultValue={variant?.barcode ?? ''} className={inputClass} /></Field>
            <Field label="Price"><input name="basePrice" type="number" required min={0} step="0.01" defaultValue={variant?.basePrice} className={inputClass} /></Field>
            <Field label="Cost (optional)"><input name="costPrice" type="number" min={0} step="0.01" defaultValue={variant?.costPrice ?? ''} className={inputClass} /></Field>
            <Field label="Attributes, one per line, such as Size: M" className="sm:col-span-2"><textarea name="attributes" rows={3} defaultValue={formatAttributes(variant?.attributes, '\n')} className={inputClass} /></Field>
            <button type="submit" className={primaryClass} disabled={busy}>{busy ? 'Saving…' : 'Save variant'}</button>
          </form>
        </Modal>
      )}
    </div>
  );
}
