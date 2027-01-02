'use client';

import Link from 'next/link';
import AdjustmentRequests from '@/components/portal/AdjustmentRequests';
import BranchStock from '@/components/portal/BranchStock';
import { usePortalAccess } from '@/components/portal/PortalAccess';

export default function InventoryPage() {
  const { membership, selectedBranch } = usePortalAccess();

  return (
    <div className="mx-auto w-full max-w-[1440px]">
      <div className="mb-7">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--portal-green)]">Branch operations</p>
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--portal-ink)] sm:text-4xl">Inventory</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--portal-muted)]">Review branch stock and submit controlled quantity adjustments.</p>
        <Link href="/portal/inventory/ledger" className="mt-3 inline-flex items-center text-sm font-semibold text-[var(--portal-green)] underline">Open stock ledger</Link>
      </div>
      {selectedBranch && <BranchStock branch={selectedBranch} />}
      {!selectedBranch && membership?.role === 'ADMIN' && (
        <section className="mb-5 rounded-2xl border bg-card p-5 text-sm text-[var(--portal-muted)]">Select a branch from the workspace header to view its inventory. Pending adjustment requests across the business are listed below.</section>
      )}
      <AdjustmentRequests />
    </div>
  );
}
