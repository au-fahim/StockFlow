'use client';

import LedgerCard from '@/components/portal/LedgerCard';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { Message, PageHeader } from '@/components/portal/ui';

export default function LedgerPage() {
  const { selectedBranch } = usePortalAccess();

  return (
    <div className="mx-auto w-full max-w-[1440px]">
      <PageHeader eyebrow="Branch operations" title="Stock ledger" description={selectedBranch?.name} back={{ href: '/portal/inventory', label: 'Back to inventory' }} />
      {selectedBranch ? <LedgerCard key={selectedBranch.id} branchId={selectedBranch.id} /> : <Message>Select a branch from the header to see its stock ledger.</Message>}
    </div>
  );
}
