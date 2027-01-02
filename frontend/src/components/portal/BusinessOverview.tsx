'use client';

import { Banknote, ClipboardList, Store } from 'lucide-react';
import BranchActivity from '@/components/portal/BranchActivity';
import MetricCards from '@/components/portal/MetricCards';
import { PageHeader } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import { Loading } from '@/components/ui/States';
import { useBranchSummary, useBusinessSummary } from '@/hook/report.hook';
import { amount } from '@/utils/amount';

/** The dashboard of an Admin: the whole business, whichever branch is chosen. */
export default function BusinessOverview() {
  const summary = useBusinessSummary();
  const branches = useBranchSummary();

  return (
    <div className="mx-auto w-full max-w-[1440px]">
      <PageHeader eyebrow="Admin workspace" title="Business overview" description="A live view of completed sales, orders, payments, and branch activity." />
      {summary.isPending && <Loading label="Loading current business data…" className="rounded-xl border bg-card p-4" />}
      {summary.isError && !summary.data && <ErrorState error={summary.error} onRetry={() => void summary.refetch()} className="rounded-xl border border-red-200 bg-card p-4 text-red-700" />}
      {summary.data && (
        <MetricCards
          label="Business metrics"
          metrics={[
            { label: 'Gross sales', value: amount(summary.data.grossSales), icon: Banknote },
            { label: 'Orders', value: summary.data.orders, icon: ClipboardList },
            { label: 'Captured payments', value: amount(summary.data.capturedPayments), icon: Banknote },
            { label: 'Active branches', value: summary.data.activeBranches, icon: Store },
          ]}
        />
      )}
      <BranchActivity title="Branch activity" summary={branches} />
    </div>
  );
}
