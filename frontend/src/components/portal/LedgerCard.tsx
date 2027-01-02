'use client';

import Link from 'next/link';
import { useState } from 'react';
import LedgerFilterForm from '@/components/forms/LedgerFilterForm';
import { Card, DataTable, dateTime, label, Pager, tableState } from '@/components/portal/ui';
import { useStockLedger } from '@/hook/inventory.hook';
import { useVariantNames } from '@/hook/product.hook';
import type { LedgerFilters } from '@/types/inventory.type';

/** Permanent stock history of one branch, or of one variant there. Mount with a key per branch so paging restarts. */
export default function LedgerCard({ branchId, variantId }: { branchId: string; variantId?: string }) {
  const [view, setView] = useState<Omit<LedgerFilters, 'limit'>>({ page: 1 });
  const entries = useStockLedger(branchId, { ...view, variantId });
  const variantName = useVariantNames();

  return (
    <Card title="Stock movements" description="Every change to stock, newest first. Entries cannot be edited.">
      <LedgerFilterForm onApply={(filters) => setView({ ...filters, page: 1 })} />
      <DataTable
        {...tableState(entries)}
        columns={['Time', ...(variantId ? [] : ['Product']), 'Movement', 'Change', 'Reason', 'Source']}
        empty="No stock movements match."
        rows={(entries.data?.data ?? []).map((entry) => ({
          key: entry.id,
          cells: [
            dateTime(entry.createdAt),
            ...(variantId ? [] : [<Link key="variant" href={`/portal/inventory/variants/${entry.variantId}`} className="font-semibold text-[var(--portal-ink)] hover:underline">{variantName(entry.variantId)}</Link>]),
            label(entry.movementType),
            <span key="delta" className={`font-semibold ${entry.quantityDelta < 0 ? 'text-amber-700' : 'text-emerald-700'}`}>{entry.quantityDelta > 0 ? '+' : ''}{entry.quantityDelta}</span>,
            entry.reason ?? '—',
            entry.referenceType ? label(entry.referenceType) : '—',
          ],
        }))}
      />
      <Pager meta={entries.data?.meta ?? null} onPage={(page) => setView((current) => ({ ...current, page }))} />
    </Card>
  );
}
