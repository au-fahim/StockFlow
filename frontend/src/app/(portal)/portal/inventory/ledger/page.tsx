'use client';

import LedgerCard from '@/components/portal/LedgerCard';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { Message, PageHeader } from '@/components/portal/ui';
import { useVariantNames } from '@/hook/useVariantNames';

export default function LedgerPage() {
  const { business, selectedBranch } = usePortalAccess();
  const variantName = useVariantNames(business?.id);
  return (
    <div className="mx-auto w-full max-w-[1440px]">
      <PageHeader eyebrow="Branch operations" title="Stock ledger" description={selectedBranch?.name} back={{ href: '/portal/inventory', label: 'Back to inventory' }} />
      {business && selectedBranch ? <LedgerCard key={selectedBranch.id} path={`/businesses/${business.id}/branches/${selectedBranch.id}/inventory-ledger`} variantName={variantName} /> : <Message>Select a branch from the header to see its stock ledger.</Message>}
    </div>
  );
}
