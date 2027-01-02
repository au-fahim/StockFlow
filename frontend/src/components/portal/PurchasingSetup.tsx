'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Truck } from 'lucide-react';
import NewPurchaseOrderForm from '@/components/forms/NewPurchaseOrderForm';
import NewSupplierForm from '@/components/forms/NewSupplierForm';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { Pager } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import { Loading } from '@/components/ui/States';
import { usePaging } from '@/hook/paging.hook';
import { useDeactivateSupplier, useSuppliers } from '@/hook/procurement.hook';
import { useAllProducts } from '@/hook/product.hook';
import { confirmAction } from '@/libs/confirm';
import type { Supplier } from '@/types/procurement.type';
import { pageOf } from '@/utils/pages';

const PAGE_SIZE = 10;
const panel = 'rounded-2xl border bg-card p-5 shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]';

/** What only an Admin may do: manage suppliers and create purchase orders. */
export default function PurchasingSetup() {
  const { branches, selectedBranch } = usePortalAccess();
  const suppliers = useSuppliers();
  const products = useAllProducts();
  const deactivate = useDeactivateSupplier();
  const { page, goTo } = usePaging();
  const [newSupplierId, setNewSupplierId] = useState('');
  const shown = suppliers.data && pageOf(suppliers.data, page, PAGE_SIZE);

  const confirmDeactivate = async ({ id, name }: Supplier) => {
    if (await confirmAction(`Deactivate supplier “${name}”?`, 'Deactivate', true)) deactivate.mutate(id);
  };

  return (
    <div className="mb-5 grid gap-5 xl:grid-cols-2">
      <section className={`min-w-0 ${panel}`}>
        <div className="mb-4 flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-xl bg-[var(--portal-green-soft)] text-[var(--portal-ink)]"><Truck size={17} aria-hidden="true" /></span>
          <div>
            <h2 className="font-semibold text-[var(--portal-ink)]">Suppliers</h2>
            <p className="mt-1 text-xs text-[var(--portal-muted)]">Supplier records are Admin-managed.</p>
          </div>
        </div>
        <NewSupplierForm onCreated={({ id }) => setNewSupplierId(id)} />
        <div className="mt-4 divide-y rounded-xl border">
          {suppliers.isPending && <Loading label="Loading suppliers…" rows={2} className="p-3" />}
          {!shown && suppliers.error && <ErrorState error={suppliers.error} onRetry={() => void suppliers.refetch()} className="p-3 text-[var(--portal-danger)]" />}
          {shown?.data.length === 0 && <p className="p-3 text-xs text-[var(--portal-muted)]">No suppliers have been added.</p>}
          {shown?.data.map((supplier) => (
            <div key={supplier.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
              <div className="min-w-0 break-words">
                <Link href={`/portal/procurement/suppliers/${supplier.id}`} className="text-sm font-semibold text-[var(--portal-ink)] hover:underline">{supplier.name}</Link>
                <p className="mt-0.5 text-xs text-[var(--portal-muted)]">{supplier.email ?? supplier.phone ?? 'No contact details'} · {supplier.status}</p>
              </div>
              {supplier.status === 'ACTIVE' && <button type="button" disabled={deactivate.isPending} onClick={() => void confirmDeactivate(supplier)} className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold text-[var(--portal-muted)] disabled:opacity-50">Deactivate</button>}
            </div>
          ))}
          <Pager meta={shown?.meta ?? null} onPage={goTo} />
        </div>
      </section>

      <section className={`min-w-0 ${panel}`}>
        <h2 className="font-semibold text-[var(--portal-ink)]">Create purchase order</h2>
        <p className="mb-4 mt-1 text-xs text-[var(--portal-muted)]">New purchase orders begin as drafts.</p>
        {!products.data && products.error && <ErrorState error={products.error} message="Your products could not be loaded." onRetry={() => void products.refetch()} className="mb-4 text-[var(--portal-danger)]" />}
        <NewPurchaseOrderForm suppliers={suppliers.data} products={products.data} branches={branches} branchId={selectedBranch?.id ?? branches[0]?.id ?? ''} newSupplierId={newSupplierId} />
      </section>
    </div>
  );
}
