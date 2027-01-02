'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import type { FormEvent } from 'react';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { actionClass, Badge, Card, DataTable, dateTime, Field, inputClass, Message, money, Notice, PageHeader, primaryClass, text } from '@/components/portal/ui';
import { useRemote, useSubmit } from '@/hook/useRemote';
import { api, type PurchaseOrder, type Supplier } from '@/libs/api';
import { confirmAction } from '@/libs/confirm';
import { Loading } from '@/components/ui/States';

export default function SupplierPage() {
  const { supplierId } = useParams<{ supplierId: string }>();
  const { business, membership } = usePortalAccess();
  const base = business && membership?.role === 'ADMIN' ? `/businesses/${business.id}` : null;
  const supplier = useRemote<Supplier>(base && `${base}/suppliers/${supplierId}`);
  const orders = useRemote<PurchaseOrder[]>(base && `${base}/purchase-orders?supplierId=${supplierId}&limit=100`);
  const { submit, busy } = useSubmit();
  const run = async (action: () => Promise<unknown>, success: string) => { if (await submit(action, success)) supplier.reload(); };
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(() => api(`${base}/suppliers/${supplierId}`, 'PATCH', { name: text(form, 'name'), ...Object.fromEntries(['contactName', 'email', 'phone', 'address', 'notes'].map((name) => [name, text(form, name) || null])) }), 'Supplier saved.');
  };
  const data = supplier.data;
  if (membership && membership.role !== 'ADMIN') return <Message>Only Admins can manage suppliers.</Message>;
  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <PageHeader eyebrow="Supplier" title={data?.name ?? 'Supplier'} back={{ href: '/portal/procurement', label: 'Back to procurement' }}>
        {data && <Badge value={data.status} />}
        {data?.status === 'ACTIVE' && <button type="button" className={actionClass} disabled={busy} onClick={() => { void confirmAction(`Deactivate ${data.name}? You cannot reactivate a supplier, or create new purchase orders for them.`, 'Deactivate', true).then((yes) => { if (yes) void run(() => api(`${base}/suppliers/${supplierId}/deactivate`, 'POST'), 'Supplier deactivated.'); }); }}>Deactivate</button>}
      </PageHeader>
      <Notice error={supplier.error} />
      {supplier.loading && <Loading label="Loading supplier…" />}
      {data && (
        <Card title="Details">
          <form key={data.id} onSubmit={save} className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="Name"><input name="name" required maxLength={200} defaultValue={data.name} className={inputClass} /></Field>
            <Field label="Contact person"><input name="contactName" maxLength={200} defaultValue={data.contactName ?? ''} className={inputClass} /></Field>
            <Field label="Email"><input name="email" type="email" maxLength={320} defaultValue={data.email ?? ''} className={inputClass} /></Field>
            <Field label="Phone"><input name="phone" maxLength={40} defaultValue={data.phone ?? ''} className={inputClass} /></Field>
            <Field label="Address"><textarea name="address" rows={3} maxLength={1000} defaultValue={data.address ?? ''} className={inputClass} /></Field>
            <Field label="Notes"><textarea name="notes" rows={3} maxLength={2000} defaultValue={data.notes ?? ''} className={inputClass} /></Field>
            <div><button type="submit" className={primaryClass} disabled={busy}>Save supplier</button></div>
          </form>
        </Card>
      )}
      <Card title="Purchase orders" description="Latest 100">
        <DataTable
          columns={['Created', 'Branch', 'Items', 'Total', 'Status']}
          loading={orders.loading}
          error={orders.error}
          empty="No purchase orders for this supplier."
          rows={(orders.data ?? []).map((order) => ({ key: order.id, cells: [<Link key="link" href={`/portal/procurement/orders/${order.id}`} className="font-semibold text-[var(--portal-ink)] hover:underline">{dateTime(order.createdAt)}</Link>, order.destinationBranch.name, order.items.length, money(order.items.reduce((sum, item) => sum + Number(item.unitCost) * item.quantity, 0)), <Badge key="status" value={order.status} />] }))}
        />
      </Card>
    </div>
  );
}
