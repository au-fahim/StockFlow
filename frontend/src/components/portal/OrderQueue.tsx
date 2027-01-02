'use client';

import Link from 'next/link';
import { useState } from 'react';
import OrderActions from '@/components/portal/OrderActions';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { Pager } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import SearchSelect from '@/components/ui/SearchSelect';
import { Empty, Loading } from '@/components/ui/States';
import { useBusinessOrders } from '@/hook/business-order.hook';
import { useExistingPage, usePaging } from '@/hook/paging.hook';
import type { BusinessOrder } from '@/types/business-order.type';
import type { OrderStatus } from '@/types/order.type';

const statusNames: Record<OrderStatus, string> = {
  PENDING_BRANCH_CONFIRMATION: 'Pending confirmation',
  CONFIRMED: 'Confirmed',
  PROCESSING: 'Processing',
  READY_FOR_PICKUP: 'Ready for pickup',
  OUT_FOR_DELIVERY: 'Out for delivery',
  COMPLETED: 'Completed',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
  DELIVERY_FAILED: 'Delivery failed',
};
const statusOptions = [{ value: '', label: 'All statuses' }, ...Object.entries(statusNames).map(([value, label]) => ({ value, label }))];
const isStatus = (value: string): value is OrderStatus => value in statusNames;
const columns = ['Order', 'Branch', 'Items', 'Fulfillment', 'Total', 'Status', 'Next actions'];
const cell = 'px-5 py-4';

export default function OrderQueue() {
  const { branches, membership, selectedBranch } = usePortalAccess();
  const [status, setStatus] = useState<OrderStatus | undefined>();
  const [source, setSource] = useState<BusinessOrder['source'] | undefined>();
  const paging = usePaging(`${selectedBranch?.id} ${status} ${source}`);
  const orders = useBusinessOrders({ page: paging.page, status, source, branchId: selectedBranch?.id });
  useExistingPage(orders, paging);
  const rows = orders.data?.data;
  const meta = orders.data?.meta;
  const branchName = (branchId: string) => branches.find(({ id }) => id === branchId)?.name ?? `Branch ${branchId.slice(0, 8)}`;

  return (
    <section className="rounded-2xl border bg-card shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4 sm:px-6">
        <div>
          <h2 className="font-semibold text-[var(--portal-ink)]">Order queue</h2>
          <p className="mt-1 text-xs text-[var(--portal-muted)]">{selectedBranch?.name ?? (membership?.role === 'ADMIN' ? 'All active branches' : 'Assigned branches')}{meta && ` · ${meta.dataCount} records`}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="flex items-center gap-2 text-xs font-medium text-[var(--portal-muted)]">
            Status
            <SearchSelect value={status ?? ''} onChange={(value) => setStatus(isStatus(value) ? value : undefined)} className="min-w-44 rounded-lg border bg-card px-2.5 py-2 text-xs text-[var(--portal-text)]" options={statusOptions} />
          </label>
          <label className="text-xs font-medium text-[var(--portal-muted)]">
            Channel
            <select value={source ?? ''} onChange={({ target: { value } }) => setSource(value === 'ONLINE' || value === 'POS' ? value : undefined)} className="ml-2 rounded-lg border bg-card px-2.5 py-2 text-xs text-[var(--portal-text)]">
              <option value="">All channels</option>
              <option value="ONLINE">Online</option>
              <option value="POS">POS</option>
            </select>
          </label>
        </div>
      </div>
      {orders.isPending && <Loading label="Loading orders…" />}
      {!rows && orders.error && <ErrorState error={orders.error} onRetry={() => void orders.refetch()} className="p-5 text-[var(--portal-danger)]" />}
      {rows?.length === 0 && <Empty>{status || source ? 'No orders match the selected filters.' : 'No orders yet. Online orders and POS sales appear here.'}</Empty>}
      {rows && rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left text-sm">
            <thead className="bg-[var(--portal-canvas)] text-xs uppercase tracking-wide text-[var(--portal-muted)]">
              <tr>{columns.map((column, index) => <th key={column} className={`px-5 py-3 font-semibold ${index === 0 ? 'sm:px-6' : ''}`}>{column}</th>)}</tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((order) => (
                <tr key={order.id}>
                  <td data-label="Order" className={`${cell} sm:px-6`}>
                    <Link href={`/portal/orders/${order.id}`} className="block font-semibold text-[var(--portal-ink)] hover:underline">{order.orderNumber}</Link>
                    <span className="mt-1 block text-xs text-[var(--portal-muted)]">{order.source} · {new Date(order.placedAt).toLocaleString()}</span>
                  </td>
                  <td data-label="Branch" className={cell}>{branchName(order.branchId)}</td>
                  <td data-label="Items" className={`max-w-56 ${cell}`}>{order.items.map((item) => `${item.quantity} × ${item.productNameSnapshot}`).join(', ')}</td>
                  <td data-label="Fulfillment" className={cell}>{order.fulfillmentType.replaceAll('_', ' ')}</td>
                  <td data-label="Total" className={`${cell} font-semibold`}>{order.grandTotal}</td>
                  <td data-label="Status" className={cell}><span className="rounded-full bg-[var(--portal-canvas)] px-2.5 py-1 text-xs font-semibold">{statusNames[order.orderStatus]}</span></td>
                  <td data-label="Next actions" className={cell}><OrderActions order={order} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager meta={meta ?? null} onPage={paging.goTo} />
    </section>
  );
}
