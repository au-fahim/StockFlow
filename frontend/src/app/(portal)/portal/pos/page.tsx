'use client';

import { usePortalAccess } from '@/components/portal/PortalAccess';
import PosTerminal from '@/components/portal/PosTerminal';

export default function PosPage() {
  const { selectedBranch } = usePortalAccess();
  if (!selectedBranch) {
    return (
      <section className="mx-auto max-w-3xl rounded-2xl border bg-card p-6">
        <h1 className="text-xl font-semibold text-[var(--portal-ink)]">Select a branch for POS</h1>
        <p className="mt-2 text-sm text-[var(--portal-muted)]">Choose an active branch from the workspace header before starting a sale.</p>
      </section>
    );
  }
  // Prices and stock belong to one branch, so another branch starts a new sale.
  return <PosTerminal key={selectedBranch.id} branch={selectedBranch} />;
}
