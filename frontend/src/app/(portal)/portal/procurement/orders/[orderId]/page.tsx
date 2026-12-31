'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { actionClass, Badge, Card, DataTable, dateTime, Details, Field, inputClass, Modal, money, Notice, PageHeader, primaryClass, text } from '@/components/portal/ui';
import { useRemote, useSubmit } from '@/hook/useRemote';
import { api, type Product, type PurchaseOrder, type Supplier } from '@/libs/api';
import { confirmAction } from '@/libs/confirm';
import SearchSelect from '@/components/ui/SearchSelect';
import { Loading } from '@/components/ui/States';

interface Line { key: string; variantId: string; name?: string; quantity: string; unitCost: string }

/** Keeps the saved record in the list, or the browser would silently select another one. */
const withCurrent = <T extends { id: string; name: string }>(list: T[] | null, current: { id: string; name: string }) =>
  list?.some((item) => item.id === current.id) ? list : [current, ...(list ?? [])];

export default function PurchaseOrderPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const { business, branches, membership } = usePortalAccess();
  const isAdmin = membership?.role === 'ADMIN';
  const base = business ? `/businesses/${business.id}` : null;
  const path = `${base}/purchase-orders/${orderId}`;
  const order = useRemote<PurchaseOrder>(base && path);
  const [lines, setLines] = useState<Line[] | null>(null);
  const [search, setSearch] = useState('');
  const suppliers = useRemote<Supplier[]>(base && lines ? `${base}/suppliers?status=ACTIVE&limit=100` : null);
  const products = useRemote<Product[]>(business && lines ? `/products/${business.id}?status=PUBLISHED&limit=100${search ? `&search=${encodeURIComponent(search)}` : ''}` : null);
  const { submit, busy } = useSubmit();
  const data = order.data;

  const run = async (action: () => Promise<unknown>, success: string) => {
    const done = await submit(action, success);
    if (done) order.reload();
    return done;
  };
  const options = (products.data ?? []).flatMap((product) => product.variants.filter((variant) => variant.status === 'ACTIVE').map((variant) => ({ id: variant.id, name: `${product.name} · ${variant.variantName} · ${product.sku}`, cost: variant.costPrice })));
  const update = (key: string, change: Partial<Line>) => setLines((current) => current?.map((line) => (line.key === key ? { ...line, ...change } : line)) ?? null);
  const startEdit = () => {
    if (data) setLines(data.items.map((item) => ({ key: item.id, variantId: item.variantId, name: `${item.variant.product.name} · ${item.variant.variantName}`, quantity: String(item.quantity), unitCost: item.unitCost })));
  };
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!lines) return;
    const form = new FormData(event.currentTarget);
    const saved = await run(() => api(path, 'PATCH', { supplierId: text(form, 'supplierId'), destinationBranchId: text(form, 'destinationBranchId'), notes: text(form, 'notes') || null, items: lines.map((line) => ({ variantId: line.variantId, quantity: Number(line.quantity), unitCost: Number(line.unitCost) })) }), 'Purchase order saved.');
    if (saved) setLines(null);
  };

  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <PageHeader eyebrow="Purchase order" title={data ? data.supplier.name : 'Purchase order'} back={{ href: '/portal/procurement', label: 'Back to procurement' }}>
        {data && <Badge value={data.status} />}
        {isAdmin && data?.status === 'DRAFT' && (
          <>
            <button type="button" className={actionClass} onClick={startEdit}>Edit</button>
            <button type="button" className={actionClass} disabled={busy} onClick={() => void run(() => api(`${path}/approve`, 'POST'), 'Purchase order approved.')}>Approve</button>
            <button type="button" className={actionClass} disabled={busy} onClick={() => { void confirmAction('Cancel this purchase order?', 'Cancel order', true).then((yes) => { if (yes) void run(() => api(`${path}/cancel`, 'POST'), 'Purchase order cancelled.'); }); }}>Cancel order</button>
          </>
        )}
      </PageHeader>
      {!lines && <Notice error={order.error} />}
      {order.loading && <Loading label="Loading purchase order…" />}
      {data && (
        <>
          <Card title="Summary"><Details items={[['Supplier', isAdmin ? <Link key="supplier" href={`/portal/procurement/suppliers/${data.supplierId}`} className="underline">{data.supplier.name}</Link> : data.supplier.name], ['Deliver to', data.destinationBranch.name], ['Created', dateTime(data.createdAt)], ['Total', money(data.items.reduce((sum, item) => sum + Number(item.unitCost) * item.quantity, 0))], ['Notes', data.notes]]} /></Card>
          <Card title="Items">
            <DataTable columns={['Product', 'SKU', 'Quantity', 'Unit cost', 'Total']} empty="No items." rows={data.items.map((item) => ({ key: item.id, cells: [`${item.variant.product.name} · ${item.variant.variantName}`, item.variant.product.sku, item.quantity, money(item.unitCost), money(Number(item.unitCost) * item.quantity)] }))} />
          </Card>
          <Card title="Goods receipts">
            <DataTable columns={['Created', 'Status']} empty="Nothing received yet." rows={data.goodsReceipts.map((receipt) => ({ key: receipt.id, cells: [<Link key="link" href={`/portal/procurement/receipts/${receipt.id}`} className="font-semibold text-[var(--portal-ink)] hover:underline">{dateTime(receipt.createdAt)}</Link>, <Badge key="status" value={receipt.status} />] }))} />
          </Card>
        </>
      )}
      {lines && data && (
        <Modal title="Edit draft purchase order" onClose={() => setLines(null)}>
          <Notice error={suppliers.error || products.error} />
          <form onSubmit={(event) => void save(event)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Supplier"><SearchSelect key={suppliers.data ? 'ready' : 'loading'} name="supplierId" required defaultValue={data.supplierId} className={inputClass} options={withCurrent(suppliers.data, data.supplier).map((item) => ({ value: item.id, label: item.name }))} /></Field>
              <Field label="Deliver to"><SearchSelect name="destinationBranchId" required defaultValue={data.destinationBranchId} className={inputClass} options={withCurrent(branches, data.destinationBranch).map((branch) => ({ value: branch.id, label: branch.name }))} /></Field>
            </div>
            <Field label="Find products"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Filter the product lists below" className={inputClass} /></Field>
            {lines.map((line) => (
              <fieldset key={line.key} className="grid gap-3 rounded-xl border p-3 sm:grid-cols-2">
                <Field label="Product" className="sm:col-span-2">
                  <SearchSelect
                    required
                    value={line.variantId}
                    placeholder="Choose a product"
                    className={inputClass}
                    onChange={(value) => { const chosen = options.find((option) => option.id === value); update(line.key, { variantId: value, name: chosen?.name ?? line.name, ...(chosen?.cost && !line.unitCost ? { unitCost: chosen.cost } : {}) }); }}
                    options={[...(line.variantId && !options.some((option) => option.id === line.variantId) ? [{ value: line.variantId, label: line.name ?? 'Current product' }] : []), ...options.map((option) => ({ value: option.id, label: option.name }))]}
                  />
                </Field>
                <Field label="Quantity"><input type="number" required min={1} step={1} value={line.quantity} onChange={(event) => update(line.key, { quantity: event.target.value })} className={inputClass} /></Field>
                <Field label="Unit cost"><input type="number" required min={0} step="0.01" value={line.unitCost} onChange={(event) => update(line.key, { unitCost: event.target.value })} className={inputClass} /></Field>
                {lines.length > 1 && <button type="button" className={`${actionClass} w-fit`} onClick={() => setLines(lines.filter((item) => item.key !== line.key))}>Remove item</button>}
              </fieldset>
            ))}
            <button type="button" className={actionClass} onClick={() => setLines([...lines, { key: crypto.randomUUID(), variantId: '', quantity: '1', unitCost: '' }])}>Add item</button>
            <Field label="Notes"><textarea name="notes" rows={2} maxLength={2000} defaultValue={data.notes ?? ''} className={inputClass} /></Field>
            <button type="submit" className={primaryClass} disabled={busy}>{busy ? 'Saving…' : 'Save purchase order'}</button>
          </form>
        </Modal>
      )}
    </div>
  );
}
