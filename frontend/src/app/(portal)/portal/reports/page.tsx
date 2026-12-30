'use client';

import { useEffect, useState } from 'react';
import { api } from '@/libs/api';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { Loading } from '@/components/ui/States';

type ReportName = 'sales' | 'inventory' | 'orders' | 'payments' | 'products' | 'activity';
const reports: { id: ReportName; label: string; description: string }[] = [
  { id: 'sales', label: 'Sales', description: 'Completed sales by branch and order source.' },
  { id: 'inventory', label: 'Inventory', description: 'Available quantities and low stock variants.' },
  { id: 'orders', label: 'Orders', description: 'Order volumes by status and sales channel.' },
  { id: 'payments', label: 'Payments', description: 'Payment totals grouped by method and status.' },
  { id: 'products', label: 'Products', description: 'Top products by units sold and revenue.' },
  { id: 'activity', label: 'Audit activity', description: 'Recent business actions recorded by the backend.' },
];

interface SalesRow { branch?: { name: string }; source: string; orders: number; grossSales: string }
interface InventoryRow { branch?: { name?: string } | null; product?: { name?: string } | null; variant?: { name?: string } | null; quantityAvailable: number; lowStockThreshold: number | null; lowStock: boolean }
interface PaymentRow { method: string; status: string; count: number; amount: string }
interface ProductRow { name: string; sku: string; category?: { name?: string } | null; unitsSold: number; revenue: string }
interface AuditRow { id: string; createdAt?: string; actorUser?: { name?: string } | null; actorMember?: { role?: string } | null; action: string; entityType: string; branch?: { name?: string } | null }

function rowsAt<T>(data: unknown, key: string): T[] {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return [];
  const value = (data as Record<string, unknown>)[key];
  return Array.isArray(value) ? value as T[] : [];
}

function recordAt(data: unknown, key: string): Record<string, number> {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
  const value = (data as Record<string, unknown>)[key];
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, number> : {};
}

function initialDate(offset: number) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return date.toISOString().slice(0, 10);
}

function queryString(values: Record<string, string | undefined>) {
  const params = new URLSearchParams(Object.entries(values).flatMap(([key, value]) => value ? [[key, value]] : []));
  return params.toString() ? `?${params}` : '';
}

function Table({ columns, rows, empty }: { columns: string[]; rows: React.ReactNode[][]; empty: string }) {
  if (!rows.length) return <p className="px-5 py-8 text-sm text-[var(--portal-muted)]">{empty}</p>;
  return <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm"><thead className="bg-[var(--portal-canvas)] text-xs uppercase tracking-wide text-[var(--portal-muted)]"><tr>{columns.map((column) => <th key={column} className="px-5 py-3 font-semibold">{column}</th>)}</tr></thead><tbody className="divide-y">{rows.map((row, index) => <tr key={index}>{row.map((cell, cellIndex) => <td key={cellIndex} data-label={columns[cellIndex]} className="px-5 py-3.5">{cell}</td>)}</tr>)}</tbody></table></div>;
}

function ReportResults({ report, data }: { report: ReportName; data: unknown }) {
  if (report === 'sales') {
    const rows = rowsAt<SalesRow>(data, 'byBranchAndSource');
    return <Table columns={['Branch', 'Source', 'Orders', 'Gross sales']} rows={rows.map((item) => [item.branch?.name ?? '—', item.source, item.orders, item.grossSales])} empty="No completed sales in this period." />;
  }
  if (report === 'inventory') {
    const rows = rowsAt<InventoryRow>(data, 'items');
    return <Table columns={['Branch', 'Product', 'Variant', 'Available', 'Threshold', 'Status']} rows={rows.map((item) => [item.branch?.name ?? '—', item.product?.name ?? '—', item.variant?.name ?? '—', item.quantityAvailable, item.lowStockThreshold ?? '—', item.lowStock ? <span className="font-semibold text-amber-700">Low stock</span> : 'In stock'])} empty="No inventory records match this report." />;
  }
  if (report === 'orders') {
    const rows = recordAt(data, 'byStatus');
    return <Table columns={['Order status', 'Count']} rows={Object.entries(rows).map(([key, value]) => [key.replaceAll('_', ' '), value])} empty="No orders in this period." />;
  }
  if (report === 'payments') {
    const rows = rowsAt<PaymentRow>(data, 'items');
    return <Table columns={['Method', 'Status', 'Count', 'Amount']} rows={rows.map((item) => [item.method, item.status, item.count, item.amount])} empty="No payment records in this period." />;
  }
  if (report === 'products') {
    const rows = rowsAt<ProductRow>(data, 'items');
    return <Table columns={['Product', 'SKU', 'Category', 'Units sold', 'Revenue']} rows={rows.map((item) => [item.name, item.sku, item.category?.name ?? '—', item.unitsSold, item.revenue])} empty="No completed product sales in this period." />;
  }
  const rows = Array.isArray(data) ? data as AuditRow[] : [];
  return <Table columns={['Time', 'Actor', 'Role', 'Action', 'Entity', 'Branch']} rows={rows.map((item) => [item.createdAt ? new Date(item.createdAt).toLocaleString() : '—', item.actorUser?.name ?? 'System', item.actorMember?.role ?? '—', item.action, item.entityType, item.branch?.name ?? 'Business-wide'])} empty="No audit activity in this period." />;
}

export default function ReportsPage() {
  const { business, membership, selectedBranch } = usePortalAccess();
  const [report, setReport] = useState<ReportName>('sales');
  const [from, setFrom] = useState(() => initialDate(-29));
  const [to, setTo] = useState(() => initialDate(0));
  const [result, setResult] = useState<{ key: string; data?: unknown; error?: string } | null>(null);
  const requestKey = [business?.id ?? '', membership?.id ?? '', selectedBranch?.id ?? 'all', report, from, to].join(':');

  useEffect(() => {
    if (!business || !membership || membership.role === 'STAFF') return;
    let active = true;
    const scope = { from, to, ...(selectedBranch ? { branchId: selectedBranch.id } : {}) };
    const endpoint = report === 'activity'
      ? `/businesses/${business.id}/audit-logs${queryString({ ...scope, page: '1', limit: '25' })}`
      : `/businesses/${business.id}/reports/${report}${queryString(report === 'inventory' ? { ...(selectedBranch ? { branchId: selectedBranch.id } : {}), page: '1', limit: '25', lowStockOnly: 'false' } : scope)}`;
    void api<unknown>(endpoint).then((data) => { if (active) setResult({ key: requestKey, data }); }).catch((reason: unknown) => {
      if (active) setResult({ key: requestKey, error: reason instanceof Error ? reason.message : 'Could not load this report.' });
    });
    return () => { active = false; };
  }, [business, membership, selectedBranch, report, from, to, requestKey]);

  if (membership?.role === 'STAFF') return <section className="mx-auto max-w-3xl rounded-2xl border bg-card p-6"><h1 className="text-xl font-semibold text-[var(--portal-ink)]">Reports are not available</h1><p className="mt-2 text-sm text-[var(--portal-muted)]">Reports are available to Admins and Managers.</p></section>;

  const selected = reports.find((item) => item.id === report)!;
  const currentResult = result?.key === requestKey ? result : null;
  return <div className="mx-auto w-full max-w-[1440px]">
    <div className="mb-7"><p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--portal-green)]">Business intelligence</p><h1 className="text-3xl font-semibold tracking-tight text-[var(--portal-ink)] sm:text-4xl">Reports</h1><p className="mt-2 text-sm leading-6 text-[var(--portal-muted)]">Backend reports scoped to your business role and branch access.</p></div>
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[250px_minmax(0,1fr)]">
      <nav aria-label="Report types" className="rounded-2xl border bg-card p-2 shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]">{reports.map((item) => <button key={item.id} type="button" onClick={() => setReport(item.id)} aria-current={report === item.id ? 'page' : undefined} className={`mb-1 block w-full rounded-xl px-3.5 py-3 text-left ${report === item.id ? 'bg-[var(--portal-green-soft)] text-[var(--portal-ink)]' : 'text-[var(--portal-muted)] hover:bg-[var(--portal-canvas)]'}`}><span className="block text-sm font-semibold">{item.label}</span><span className="mt-1 block text-xs leading-5">{item.description}</span></button>)}</nav>
      <section className="min-w-0 rounded-2xl border bg-card shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b px-5 py-4 sm:px-6"><div><h2 className="text-lg font-semibold text-[var(--portal-ink)]">{selected.label}</h2><p className="mt-1 text-sm text-[var(--portal-muted)]">{selected.description}{selectedBranch ? ` · ${selectedBranch.name}` : ''}</p></div><div className="flex flex-wrap gap-2"><label className="text-xs font-medium text-[var(--portal-muted)]">From<input type="date" value={from} max={to} onChange={(event) => setFrom(event.target.value)} className="mt-1 block rounded-lg border bg-card px-2.5 py-2 text-sm text-[var(--portal-text)]" /></label><label className="text-xs font-medium text-[var(--portal-muted)]">To<input type="date" value={to} min={from} onChange={(event) => setTo(event.target.value)} className="mt-1 block rounded-lg border bg-card px-2.5 py-2 text-sm text-[var(--portal-text)]" /></label></div></div>
        {currentResult?.error ? <p role="alert" className="mx-5 mt-4 rounded-xl border border-red-200 bg-card p-3 text-sm text-red-700">{currentResult.error}</p> : currentResult ? <ReportResults report={report} data={currentResult.data} /> : <Loading label="Loading report…" />}
      </section>
    </div>
  </div>;
}
