import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Card, DataTable, tableState } from '@/components/portal/ui';
import type { useBranchSummary } from '@/hook/report.hook';
import { amount } from '@/utils/amount';

/** The last 30 days of each branch in the summary. */
export default function BranchActivity({ title, summary }: { title: string; summary: ReturnType<typeof useBranchSummary> }) {
  return (
    <Card
      title={title}
      description="Reporting period: last 30 days"
      className="mt-7"
      actions={<Link href="/portal/reports" className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-[var(--portal-ink)] hover:bg-[var(--portal-green-soft)]">View reports <ArrowRight size={14} aria-hidden="true" /></Link>}
    >
      <DataTable
        {...tableState(summary)}
        columns={['Branch', 'Orders', 'Gross sales', 'Low stock']}
        empty="No report activity is available for this period."
        pageSize={10}
        rows={(summary.data?.items ?? []).map(({ id, name, code, orders, grossSales, lowStockVariants }) => ({
          key: id,
          cells: [
            <span key="branch" className="font-medium text-[var(--portal-ink)]">{name}<span className="ml-2 text-xs font-normal text-[var(--portal-muted)]">{code}</span></span>,
            orders,
            amount(grossSales),
            lowStockVariants,
          ],
        }))}
      />
    </Card>
  );
}
