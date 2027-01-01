'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import SupplierForm from '@/components/forms/SupplierForm';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { actionClass, Badge, Card, DataTable, dateTime, Message, money, PageHeader, Pager, tableState } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import { Loading } from '@/components/ui/States';
import { usePaging } from '@/hook/paging.hook';
import { useDeactivateSupplier, usePurchaseOrders, useSupplier } from '@/hook/procurement.hook';
import { confirmAction } from '@/libs/confirm';

function SupplierDetails({ supplierId }: { supplierId: string }) {
  const { data, isPending, error, refetch } = useSupplier(supplierId);
  const { page, goTo } = usePaging();
  const orders = usePurchaseOrders({ page, supplierId });
  const deactivate = useDeactivateSupplier();
  const meta = orders.data?.meta;

  const confirmDeactivate = async (name: string) => {
    if (await confirmAction(`Deactivate ${name}? You cannot reactivate a supplier, or create new purchase orders for them.`, 'Deactivate', true)) deactivate.mutate(supplierId);
  };

  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <PageHeader eyebrow="Supplier" title={data?.name ?? 'Supplier'} back={{ href: '/portal/procurement', label: 'Back to procurement' }}>
        {data && <Badge value={data.status} />}
        {data?.status === 'ACTIVE' && <button type="button" className={actionClass} disabled={deactivate.isPending} onClick={() => void confirmDeactivate(data.name)}>Deactivate</button>}
      </PageHeader>
      {isPending && <Loading label="Loading supplier…" />}
      {!data && error && <ErrorState error={error} onRetry={() => void refetch()} className="mb-5 text-[var(--portal-danger)]" />}
      {data && <Card title="Details"><SupplierForm key={data.id} supplier={data} /></Card>}
      <Card title="Purchase orders" description={meta && `${meta.dataCount} records`}>
        <DataTable
          {...tableState(orders)}
          columns={['Created', 'Branch', 'Items', 'Total', 'Status']}
          empty="No purchase orders for this supplier."
          rows={(orders.data?.data ?? []).map((order) => ({ key: order.id, cells: [<Link key="link" href={`/portal/procurement/orders/${order.id}`} className="font-semibold text-[var(--portal-ink)] hover:underline">{dateTime(order.createdAt)}</Link>, order.destinationBranch.name, order.items.length, money(order.items.reduce((sum, item) => sum + Number(item.unitCost) * item.quantity, 0)), <Badge key="status" value={order.status} />] }))}
        />
        <Pager meta={meta ?? null} onPage={goTo} />
      </Card>
    </div>
  );
}

export default function SupplierPage() {
  const { supplierId } = useParams<{ supplierId: string }>();
  const { membership } = usePortalAccess();
  if (membership?.role !== 'ADMIN') return <Message>Only Admins can manage suppliers.</Message>;
  return <SupplierDetails supplierId={supplierId} />;
}
