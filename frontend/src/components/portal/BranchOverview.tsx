'use client';

import { Activity, Banknote, Boxes, ClipboardList } from 'lucide-react';
import BranchActivity from '@/components/portal/BranchActivity';
import MetricCards from '@/components/portal/MetricCards';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { PageHeader } from '@/components/portal/ui';
import { Loading } from '@/components/ui/States';
import { useBranchSummary } from '@/hook/report.hook';
import { amount } from '@/utils/amount';

/** The dashboard of a Manager: the chosen branch, or the first of the assigned ones. */
export default function BranchOverview() {
  const { selectedBranch } = usePortalAccess();
  const summary = useBranchSummary(selectedBranch?.id);
  const branch = summary.data?.items[0];

  return (
    <div className="mx-auto w-full max-w-[1440px]">
      <PageHeader eyebrow="Manager workspace" title={`${selectedBranch?.name ?? branch?.name ?? 'Branch'} overview`} description="A live view of activity and stock alerts for your assigned branch." />
      {summary.isPending && <Loading label="Loading current business data…" className="rounded-xl border bg-card p-4" />}
      {branch && (
        <MetricCards
          label="Branch metrics"
          metrics={[
            { label: 'Gross sales', value: amount(branch.grossSales), icon: Banknote },
            { label: 'Orders', value: branch.orders, icon: ClipboardList },
            { label: 'Low stock variants', value: branch.lowStockVariants, icon: Boxes },
            { label: 'Completed orders', value: branch.ordersByStatus.COMPLETED ?? 0, icon: Activity },
          ]}
        />
      )}
      <BranchActivity title="Order activity" summary={summary} />
    </div>
  );
}
