'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Card, DataTable, dateTime, Field, inputClass, label, Pager, primaryClass, text, toIso } from '@/components/portal/ui';
import { useRemote } from '@/hook/useRemote';
import type { LedgerEntry, MovementType } from '@/libs/api';
import SearchSelect from '@/components/ui/SearchSelect';

const movements: MovementType[] = ['PURCHASE_RECEIPT', 'POS_SALE', 'ORDER_RESERVATION', 'RESERVATION_RELEASE', 'TRANSFER_DISPATCH', 'TRANSFER_RECEIPT', 'RETURN_RESTOCK', 'STOCK_ADJUSTMENT'];

/** Permanent stock history of one branch. Mount with a key per branch so paging restarts. */
export default function LedgerCard({ path, variantId, variantName }: { path: string; variantId?: string; variantName?: (id: string) => string }) {
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const query = new URLSearchParams({ page: String(page), limit: '25', ...filters, ...(variantId ? { variantId } : {}) });
  const entries = useRemote<LedgerEntry[]>(`${path}?${query}`);
  const search = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values = { movementType: text(form, 'movementType'), from: toIso(form.get('from')) ?? '', to: toIso(form.get('to')) ?? '' };
    setFilters(Object.fromEntries(Object.entries(values).filter(([, value]) => value)));
    setPage(1);
  };
  return (
    <Card title="Stock movements" description="Every change to stock, newest first. Entries cannot be edited.">
      <form onSubmit={search} className="grid items-end gap-3 border-b p-5 sm:grid-cols-4">
        <Field label="Movement"><SearchSelect name="movementType" className={inputClass} options={[{ value: '', label: 'All movements' }, ...movements.map((item) => ({ value: item, label: label(item) }))]} /></Field>
        <Field label="From"><input name="from" type="datetime-local" className={inputClass} /></Field>
        <Field label="To"><input name="to" type="datetime-local" className={inputClass} /></Field>
        <button type="submit" className={primaryClass}>Apply</button>
      </form>
      <DataTable
        columns={['Time', ...(variantName ? ['Product'] : []), 'Movement', 'Change', 'Reason', 'Source']}
        loading={entries.loading}
        error={entries.error}
        empty="No stock movements match."
        rows={(entries.data ?? []).map((entry) => ({
          key: entry.id,
          cells: [
            dateTime(entry.createdAt),
            ...(variantName ? [<Link key="variant" href={`/portal/inventory/variants/${entry.variantId}`} className="font-semibold text-[var(--portal-ink)] hover:underline">{variantName(entry.variantId)}</Link>] : []),
            label(entry.movementType),
            <span key="delta" className={`font-semibold ${entry.quantityDelta < 0 ? 'text-amber-700' : 'text-emerald-700'}`}>{entry.quantityDelta > 0 ? '+' : ''}{entry.quantityDelta}</span>,
            entry.reason ?? '—',
            entry.referenceType ? label(entry.referenceType) : '—',
          ],
        }))}
      />
      <Pager meta={entries.meta} onPage={setPage} />
    </Card>
  );
}
