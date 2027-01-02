'use client';

import { useState } from 'react';
import ReportPeriodForm from '@/components/forms/ReportPeriodForm';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { ActivityTable, InventoryTable, OrdersTable, PaymentsTable, ProductsTable, SalesTable } from '@/components/portal/ReportTables';
import { PageHeader } from '@/components/portal/ui';
import type { ReportPeriod } from '@/types/report.type';
import { lastDays } from '@/utils/period';

const reports = [
  { name: 'Sales', description: 'Completed sales by branch and order source.', Table: SalesTable },
  { name: 'Inventory', description: 'Available quantities and low stock variants.', Table: InventoryTable },
  { name: 'Orders', description: 'Order volumes by status and sales channel.', Table: OrdersTable },
  { name: 'Payments', description: 'Payment totals grouped by method and status.', Table: PaymentsTable },
  { name: 'Products', description: 'Top products by units sold and revenue.', Table: ProductsTable },
  { name: 'Audit activity', description: 'Recent business actions recorded by the backend.', Table: ActivityTable },
];

export default function ReportsPage() {
  const { membership, selectedBranch } = usePortalAccess();
  const [report, setReport] = useState(reports[0]);
  const [initialPeriod] = useState(() => lastDays(30));
  const [period, setPeriod] = useState<ReportPeriod>(initialPeriod);

  if (membership?.role === 'STAFF') {
    return (
      <section className="mx-auto max-w-3xl rounded-2xl border bg-card p-6">
        <h1 className="text-xl font-semibold text-[var(--portal-ink)]">Reports are not available</h1>
        <p className="mt-2 text-sm text-[var(--portal-muted)]">Reports are available to Admins and Managers.</p>
      </section>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1440px]">
      <PageHeader eyebrow="Business intelligence" title="Reports" description="Backend reports scoped to your business role and branch access." />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[250px_minmax(0,1fr)]">
        <nav aria-label="Report types" className="rounded-2xl border bg-card p-2 shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]">
          {reports.map((item) => (
            <button
              key={item.name}
              type="button"
              onClick={() => setReport(item)}
              aria-current={report === item ? 'page' : undefined}
              className={`mb-1 block w-full rounded-xl px-3.5 py-3 text-left ${report === item ? 'bg-[var(--portal-green-soft)] text-[var(--portal-ink)]' : 'text-[var(--portal-muted)] hover:bg-[var(--portal-canvas)]'}`}
            >
              <span className="block text-sm font-semibold">{item.name}</span>
              <span className="mt-1 block text-xs leading-5">{item.description}</span>
            </button>
          ))}
        </nav>
        <section className="min-w-0 rounded-2xl border bg-card shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b px-5 py-4 sm:px-6">
            <div>
              <h2 className="text-lg font-semibold text-[var(--portal-ink)]">{report.name}</h2>
              <p className="mt-1 text-sm text-[var(--portal-muted)]">{report.description}{selectedBranch ? ` · ${selectedBranch.name}` : ''}</p>
            </div>
            <ReportPeriodForm initial={initialPeriod} onChange={setPeriod} />
          </div>
          <report.Table filters={{ ...period, branchId: selectedBranch?.id }} />
        </section>
      </div>
    </div>
  );
}
