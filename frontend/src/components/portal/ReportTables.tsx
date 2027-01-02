'use client';

import { DataTable, Pager, tableState } from '@/components/portal/ui';
import { useAuditLogs } from '@/hook/audit.hook';
import { useExistingPage, usePaging } from '@/hook/paging.hook';
import { useInventoryReport, useOrdersReport, usePaymentsReport, useProductsReport, useSalesReport } from '@/hook/report.hook';
import type { ReportFilters } from '@/types/report.type';

interface ReportProps {
  filters: ReportFilters;
}

export function SalesTable({ filters }: ReportProps) {
  const report = useSalesReport(filters);
  return (
    <DataTable
      {...tableState(report)}
      columns={['Branch', 'Source', 'Orders', 'Gross sales']}
      pageSize={20}
      empty="No completed sales in this period."
      rows={(report.data?.byBranchAndSource ?? []).map(({ branch, source, orders, grossSales }) => ({
        key: `${branch?.id} ${source}`,
        cells: [branch?.name ?? '—', source, orders, grossSales],
      }))}
    />
  );
}

/** Stock has no dates: the report shows what each branch has now. */
export function InventoryTable({ filters: { branchId } }: ReportProps) {
  const paging = usePaging(branchId);
  const report = useInventoryReport(paging.page, branchId);
  useExistingPage(report, paging);
  return (
    <>
      <DataTable
        {...tableState(report)}
        columns={['Branch', 'Product', 'Variant', 'Available', 'Threshold', 'Status']}
        empty="No inventory records match this report."
        rows={(report.data?.data ?? []).map(({ branch, product, variant, quantityAvailable, lowStockThreshold, lowStock }) => ({
          key: `${branch.id} ${variant.id}`,
          cells: [branch.name, product.name, variant.name, quantityAvailable, lowStockThreshold ?? '—', lowStock ? <span key="status" className="font-semibold text-amber-700">Low stock</span> : 'In stock'],
        }))}
      />
      <Pager meta={report.data?.meta ?? null} onPage={paging.goTo} />
    </>
  );
}

export function OrdersTable({ filters }: ReportProps) {
  const report = useOrdersReport(filters);
  return (
    <DataTable
      {...tableState(report)}
      columns={['Order status', 'Count']}
      empty="No orders in this period."
      rows={Object.entries(report.data?.byStatus ?? {}).map(([status, count]) => ({ key: status, cells: [status.replaceAll('_', ' '), count] }))}
    />
  );
}

export function PaymentsTable({ filters }: ReportProps) {
  const report = usePaymentsReport(filters);
  return (
    <DataTable
      {...tableState(report)}
      columns={['Method', 'Status', 'Count', 'Amount']}
      empty="No payment records in this period."
      rows={(report.data?.items ?? []).map(({ method, status, count, amount }) => ({ key: `${method} ${status}`, cells: [method, status, count, amount] }))}
    />
  );
}

export function ProductsTable({ filters }: ReportProps) {
  const paging = usePaging(JSON.stringify(filters));
  const report = useProductsReport(filters, paging.page);
  useExistingPage(report, paging);
  return (
    <>
      <DataTable
        {...tableState(report)}
        columns={['Product', 'SKU', 'Category', 'Units sold', 'Revenue']}
        empty="No completed product sales in this period."
        rows={(report.data?.data.items ?? []).map(({ id, name, sku, category, unitsSold, revenue }) => ({ key: id, cells: [name, sku, category.name, unitsSold, revenue] }))}
      />
      <Pager meta={report.data?.meta ?? null} onPage={paging.goTo} />
    </>
  );
}

export function ActivityTable({ filters }: ReportProps) {
  const paging = usePaging(JSON.stringify(filters));
  const logs = useAuditLogs({ ...filters, page: paging.page });
  useExistingPage(logs, paging);
  return (
    <>
      <DataTable
        {...tableState(logs)}
        columns={['Time', 'Actor', 'Role', 'Action', 'Entity', 'Branch']}
        empty="No audit activity in this period."
        rows={(logs.data?.data ?? []).map(({ id, createdAt, actorUser, actorMember, action, entityType, branch }) => ({
          key: id,
          cells: [new Date(createdAt).toLocaleString(), actorUser?.name ?? 'System', actorMember?.role ?? '—', action, entityType, branch?.name ?? 'Business-wide'],
        }))}
      />
      <Pager meta={logs.data?.meta ?? null} onPage={paging.goTo} />
    </>
  );
}
