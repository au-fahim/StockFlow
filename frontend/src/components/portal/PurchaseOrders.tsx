'use client';

import Link from 'next/link';
import { Check, ClipboardCheck, Plus, X } from 'lucide-react';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { Pager } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import { Empty, Loading } from '@/components/ui/States';
import { usePaging } from '@/hook/paging.hook';
import { useApprovePurchaseOrder, useCancelPurchaseOrder, usePurchaseOrders, useStartGoodsReceipt } from '@/hook/procurement.hook';
import { confirmAction } from '@/libs/confirm';
import type { GoodsReceipt, PurchaseOrder } from '@/types/procurement.type';

const action = 'inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-semibold text-[var(--portal-ink)] disabled:opacity-50';

const totalOf = ({ items }: PurchaseOrder) => items.reduce((sum, { unitCost, quantity }) => sum + Number(unitCost) * quantity, 0);
/** A second receipt can start only after the last one is approved. */
const canReceive = ({ status, goodsReceipts }: PurchaseOrder) => ['APPROVED', 'PARTIALLY_RECEIVED'].includes(status) && goodsReceipts.every((receipt) => receipt.status === 'APPROVED');

/** `onReceive` opens the form for the quantities of a receipt that has just been started. */
export default function PurchaseOrders({ onReceive }: { onReceive: (receipt: GoodsReceipt) => void }) {
  const { membership, selectedBranch } = usePortalAccess();
  const isAdmin = membership?.role === 'ADMIN';
  const { page, goTo } = usePaging(selectedBranch?.id);
  const orders = usePurchaseOrders({ page, branchId: selectedBranch?.id });
  const approve = useApprovePurchaseOrder();
  const cancel = useCancelPurchaseOrder();
  const start = useStartGoodsReceipt();
  const rows = orders.data?.data;

  const confirmCancel = async ({ id, supplier }: PurchaseOrder) => {
    if (await confirmAction(`Cancel the purchase order for ${supplier.name}?`, 'Cancel order', true)) cancel.mutate(id);
  };

  return (
    <section className="mb-5 rounded-2xl border bg-card shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]">
      <div className="flex items-center gap-3 border-b px-5 py-4 sm:px-6">
        <span className="flex size-9 items-center justify-center rounded-xl bg-[var(--portal-green-soft)] text-[var(--portal-ink)]"><ClipboardCheck size={17} aria-hidden="true" /></span>
        <div>
          <h2 className="font-semibold text-[var(--portal-ink)]">Purchase orders</h2>
          <p className="mt-1 text-xs text-[var(--portal-muted)]">{selectedBranch?.name ?? (isAdmin ? 'All branches' : 'Assigned branches')}</p>
        </div>
      </div>
      {orders.isPending && <Loading label="Loading purchase orders…" />}
      {!rows && orders.error && <ErrorState error={orders.error} onRetry={() => void orders.refetch()} className="p-5 text-[var(--portal-danger)]" />}
      {rows?.length === 0 && <Empty>{isAdmin ? 'No purchase orders found. Create a draft above to start one.' : 'No purchase orders found.'}</Empty>}
      {rows && rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-[var(--portal-canvas)] text-xs uppercase tracking-wide text-[var(--portal-muted)]">
              <tr><th className="px-5 py-3 font-semibold sm:px-6">Supplier / Branch</th><th className="px-5 py-3 font-semibold">Items</th><th className="px-5 py-3 font-semibold">Estimated total</th><th className="px-5 py-3 font-semibold">Status</th><th className="px-5 py-3 font-semibold">Actions</th></tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((order) => {
                const saving = [approve, cancel, start].some(({ isPending, variables }) => isPending && variables === order.id);
                const canCancel = isAdmin && ['DRAFT', 'APPROVED'].includes(order.status) && !order.goodsReceipts.length;
                return (
                  <tr key={order.id}>
                    <td data-label="Supplier / Branch" className="px-5 py-4 sm:px-6">
                      <Link href={`/portal/procurement/orders/${order.id}`} className="block font-semibold text-[var(--portal-ink)] hover:underline">{order.supplier.name}</Link>
                      <span className="mt-1 block text-xs text-[var(--portal-muted)]">{order.destinationBranch.name} · {new Date(order.createdAt).toLocaleDateString()}</span>
                    </td>
                    <td data-label="Items" className="max-w-64 px-5 py-4">{order.items.map(({ quantity, variant }) => `${quantity} × ${variant.product.name} ${variant.variantName}`).join(', ')}</td>
                    <td data-label="Estimated total" className="px-5 py-4">{totalOf(order).toFixed(2)}</td>
                    <td data-label="Status" className="px-5 py-4"><span className="rounded-full bg-[var(--portal-canvas)] px-2.5 py-1 text-xs font-semibold">{order.status.replaceAll('_', ' ')}</span></td>
                    <td data-label="Actions" className="px-5 py-4">
                      <div className="flex flex-wrap gap-1.5">
                        {isAdmin && order.status === 'DRAFT' && <button type="button" disabled={saving} onClick={() => approve.mutate(order.id)} className={action}><Check size={13} aria-hidden="true" />Approve</button>}
                        {canCancel && <button type="button" disabled={saving} onClick={() => void confirmCancel(order)} className={action}><X size={13} aria-hidden="true" />Cancel</button>}
                        {canReceive(order) && <button type="button" disabled={saving} onClick={() => start.mutate(order.id, { onSuccess: onReceive })} className={action}><Plus size={13} aria-hidden="true" />Start receipt</button>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pager meta={orders.data?.meta ?? null} onPage={goTo} />
    </section>
  );
}
