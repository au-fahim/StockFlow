'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import ReasonDialog from '@/components/portal/ReasonDialog';
import { Pager } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import { Empty, Loading } from '@/components/ui/States';
import { usePaging } from '@/hook/paging.hook';
import { useApproveGoodsReceipt, useGoodsReceipts, useReportReceiptIssue } from '@/hook/procurement.hook';
import type { GoodsReceipt } from '@/types/procurement.type';

const action = 'inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-semibold text-[var(--portal-ink)] disabled:opacity-50';

export default function GoodsReceipts({ onReceive }: { onReceive: (receipt: GoodsReceipt) => void }) {
  const { membership, selectedBranch } = usePortalAccess();
  const { page, goTo } = usePaging(selectedBranch?.id);
  const receipts = useGoodsReceipts({ page, branchId: selectedBranch?.id });
  const approve = useApproveGoodsReceipt();
  const report = useReportReceiptIssue();
  const [reporting, setReporting] = useState<string | null>(null);
  const rows = receipts.data?.data;
  const canApprove = membership?.role !== 'STAFF';

  return (
    <section className="rounded-2xl border bg-card shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]">
      <div className="border-b px-5 py-4 sm:px-6">
        <h2 className="font-semibold text-[var(--portal-ink)]">Goods receipts</h2>
        <p className="mt-1 text-xs text-[var(--portal-muted)]">Receiving quantities are added to inventory after a Manager or Admin approves the receipt.</p>
      </div>
      {receipts.isPending && <Loading label="Loading goods receipts…" />}
      {!rows && receipts.error && <ErrorState error={receipts.error} onRetry={() => void receipts.refetch()} className="p-5 text-[var(--portal-danger)]" />}
      {rows?.length === 0 && <Empty>No goods receipts found. Start one from an approved purchase order.</Empty>}
      {rows && rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-[var(--portal-canvas)] text-xs uppercase tracking-wide text-[var(--portal-muted)]">
              <tr><th className="px-5 py-3 font-semibold sm:px-6">Branch / PO</th><th className="px-5 py-3 font-semibold">Receipt items</th><th className="px-5 py-3 font-semibold">Status</th><th className="px-5 py-3 font-semibold">Discrepancy</th><th className="px-5 py-3 font-semibold">Actions</th></tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((receipt) => {
                const saving = (approve.isPending && approve.variables === receipt.id) || (report.isPending && report.variables.id === receipt.id);
                return (
                  <tr key={receipt.id}>
                    <td data-label="Branch / PO" className="px-5 py-4 sm:px-6">
                      <Link href={`/portal/procurement/receipts/${receipt.id}`} className="block font-semibold text-[var(--portal-ink)] hover:underline">{receipt.branch.name}</Link>
                      <span className="mt-1 block text-xs text-[var(--portal-muted)]">PO {receipt.purchaseOrderId.slice(0, 8)} · {new Date(receipt.createdAt).toLocaleDateString()}</span>
                    </td>
                    <td data-label="Receipt items" className="max-w-64 px-5 py-4">{receipt.items.map(({ variant, receivedQty, expectedQty }) => `${variant.product.name}: ${receivedQty}/${expectedQty} received`).join(', ')}</td>
                    <td data-label="Status" className="px-5 py-4"><span className="rounded-full bg-[var(--portal-canvas)] px-2.5 py-1 text-xs font-semibold">{receipt.status}</span></td>
                    <td data-label="Discrepancy" className="max-w-52 px-5 py-4 text-xs">{receipt.discrepancyReason ?? '—'}</td>
                    <td data-label="Actions" className="px-5 py-4">
                      <div className="flex flex-wrap gap-1.5">
                        {receipt.status === 'DRAFT' && <button type="button" onClick={() => onReceive(receipt)} className={action}>Enter quantities</button>}
                        {canApprove && ['SUBMITTED', 'DISCREPANCY'].includes(receipt.status) && <button type="button" disabled={saving} onClick={() => approve.mutate(receipt.id)} className={action}><Check size={13} aria-hidden="true" />Approve receipt</button>}
                        {receipt.status === 'SUBMITTED' && <button type="button" disabled={saving} onClick={() => setReporting(receipt.id)} className={action}><X size={13} aria-hidden="true" />Report issue</button>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pager meta={receipts.data?.meta ?? null} onPage={goTo} />

      {reporting && (
        <ReasonDialog
          title="Report receipt discrepancy"
          size="max-w-md"
          keepOpen
          action="Report issue"
          busy={report.isPending}
          onClose={() => setReporting(null)}
          onSubmit={(reason) => report.mutate({ id: reporting, reason }, { onSuccess: () => setReporting(null) })}
        />
      )}
    </section>
  );
}
