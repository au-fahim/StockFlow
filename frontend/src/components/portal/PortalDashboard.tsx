'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Activity, ArrowRight, Banknote, Boxes, ClipboardList, Store } from 'lucide-react';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { api } from '@/libs/api';
import { Empty, Loading } from '@/components/ui/States';

interface BusinessSummary {
  activeBranches: number;
  orders: number;
  completedOrders: number;
  onlineOrders: number;
  posOrders: number;
  grossSales: string;
  capturedPayments: string;
  capturedPaymentCount: number;
}

interface BranchSummaryItem {
  id: string;
  name: string;
  code: string;
  orders: number;
  grossSales: string;
  lowStockVariants: number;
  ordersByStatus: Record<string, number>;
}

interface BranchSummary { items: BranchSummaryItem[] }

function Metric({ label, value, icon: Icon }: { label: string; value: string | number; icon: typeof Store }) {
  return (
    <article className="rounded-2xl border bg-card p-5 shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-[var(--portal-muted)]">{label}</p>
        <span className="flex size-9 items-center justify-center rounded-xl bg-[var(--portal-green-soft)] text-[var(--portal-ink)]"><Icon size={17} aria-hidden="true" /></span>
      </div>
      <p className="mt-4 text-2xl font-semibold tracking-tight text-[var(--portal-ink)]">{value}</p>
    </article>
  );
}

function money(amount: string) {
  const value = Number(amount);
  return Number.isFinite(value) ? new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value) : amount;
}

export default function PortalDashboard() {
  const { business, membership, selectedBranch } = usePortalAccess();
  const [summary, setSummary] = useState<BusinessSummary | null>(null);
  const [branches, setBranches] = useState<BranchSummaryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!business || !membership || membership.role === 'STAFF') return;
    let active = true;
    queueMicrotask(() => {
      if (active) {
        setLoading(true);
        setError('');
      }
    });
    const base = `/businesses/${business.id}/reports`;
    const branchQuery = selectedBranch ? `?branchId=${encodeURIComponent(selectedBranch.id)}` : '';
    const requests = membership.role === 'ADMIN'
      ? Promise.all([api<BusinessSummary>(`${base}/business-summary`), api<BranchSummary>(`${base}/branch-summary`)]).then(([businessSummary, branchSummary]) => ({ businessSummary, branchSummary }))
      : api<BranchSummary>(`${base}/branch-summary${branchQuery}`).then((branchSummary) => ({ businessSummary: null, branchSummary }));

    void requests.then((result) => {
      if (!active) return;
      setSummary(result.businessSummary);
      setBranches(result.branchSummary.items);
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : 'Could not load dashboard data.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [business, membership, selectedBranch]);

  if (!membership) return null;
  if (membership.role === 'STAFF') {
    return (
      <div className="mx-auto w-full max-w-[1440px]">
        <PageHeading role="Staff" title="Operations workspace" subtitle="Your assigned branch workspace is ready for day-to-day tasks." />
        <section className="rounded-2xl border bg-card p-6 shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]">
          <div className="flex items-start gap-4">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[var(--portal-green-soft)] text-[var(--portal-ink)]"><Activity size={20} aria-hidden="true" /></span>
            <div><h2 className="font-semibold text-[var(--portal-ink)]">{selectedBranch?.name ?? 'Assigned branch'}</h2><p className="mt-1 text-sm leading-6 text-[var(--portal-muted)]">Choose a task to start.</p>
              <div className="mt-4 flex flex-wrap gap-2">{[['/portal/pos', 'New sale'], ['/portal/orders', 'Orders'], ['/portal/inventory', 'Check stock'], ['/portal/transfers', 'Transfers'], ['/portal/returns', 'Returns']].map(([href, name]) => <Link key={href} href={href} className="rounded-xl border px-4 py-2.5 text-sm font-semibold text-[var(--portal-ink)] hover:bg-[var(--portal-green-soft)]">{name}</Link>)}</div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const branch = membership.role === 'MANAGER' ? branches[0] : null;
  const title = membership.role === 'ADMIN' ? 'Business overview' : `${selectedBranch?.name ?? branch?.name ?? 'Branch'} overview`;
  const subtitle = membership.role === 'ADMIN' ? 'A live view of completed sales, orders, payments, and branch activity.' : 'A live view of activity and stock alerts for your assigned branch.';

  return (
    <div className="mx-auto w-full max-w-[1440px]">
      <PageHeading role={membership.role === 'ADMIN' ? 'Admin' : 'Manager'} title={title} subtitle={subtitle} />
      {loading && <Loading label="Loading current business data…" className="mb-5 rounded-xl border bg-card p-4" />}
      {error && <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-card p-4 text-sm text-red-700">{error}</p>}

      {membership.role === 'ADMIN' && summary && (
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Business metrics">
          <Metric label="Gross sales" value={money(summary.grossSales)} icon={Banknote} />
          <Metric label="Orders" value={summary.orders} icon={ClipboardList} />
          <Metric label="Captured payments" value={money(summary.capturedPayments)} icon={Banknote} />
          <Metric label="Active branches" value={summary.activeBranches} icon={Store} />
        </section>
      )}
      {membership.role === 'MANAGER' && branch && (
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Branch metrics">
          <Metric label="Gross sales" value={money(branch.grossSales)} icon={Banknote} />
          <Metric label="Orders" value={branch.orders} icon={ClipboardList} />
          <Metric label="Low stock variants" value={branch.lowStockVariants} icon={Boxes} />
          <Metric label="Completed orders" value={branch.ordersByStatus.COMPLETED ?? 0} icon={Activity} />
        </section>
      )}

      <section className="mt-7 rounded-2xl border bg-card shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]" aria-labelledby="branch-activity-title">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4 sm:px-6">
          <div><h2 id="branch-activity-title" className="font-semibold text-[var(--portal-ink)]">{membership.role === 'ADMIN' ? 'Branch activity' : 'Order activity'}</h2><p className="mt-1 text-xs text-[var(--portal-muted)]">Reporting period: last 30 days</p></div>
          <Link href="/portal/reports" className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-[var(--portal-ink)] hover:bg-[var(--portal-green-soft)]">View reports <ArrowRight size={14} aria-hidden="true" /></Link>
        </div>
        {branches.length ? (
          <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead className="bg-[var(--portal-canvas)] text-xs uppercase tracking-wide text-[var(--portal-muted)]"><tr><th className="px-5 py-3 font-semibold sm:px-6">Branch</th><th className="px-5 py-3 font-semibold">Orders</th><th className="px-5 py-3 font-semibold">Gross sales</th><th className="px-5 py-3 font-semibold">Low stock</th></tr></thead><tbody className="divide-y">{branches.map((item) => <tr key={item.id}><td data-label="Branch" className="px-5 py-4 font-medium text-[var(--portal-ink)] sm:px-6">{item.name}<span className="ml-2 text-xs font-normal text-[var(--portal-muted)]">{item.code}</span></td><td data-label="Orders" className="px-5 py-4">{item.orders}</td><td data-label="Gross sales" className="px-5 py-4">{money(item.grossSales)}</td><td data-label="Low stock" className="px-5 py-4">{item.lowStockVariants}</td></tr>)}</tbody></table></div>
        ) : !loading && !error ? <Empty>No report activity is available for this period.</Empty> : null}
      </section>
    </div>
  );
}

function PageHeading({ role, title, subtitle }: { role: string; title: string; subtitle: string }) {
  return <div className="mb-7"><p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--portal-green)]">{role} workspace</p><h1 className="text-3xl font-semibold tracking-tight text-[var(--portal-ink)] sm:text-4xl">{title}</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--portal-muted)]">{subtitle}</p></div>;
}
