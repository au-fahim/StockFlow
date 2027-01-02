'use client';

import { useParams } from 'next/navigation';
import LedgerCard from '@/components/portal/LedgerCard';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { Card, DataTable, dateTime, Details, Message, PageHeader, tableState } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import { Loading } from '@/components/ui/States';
import { useStockBalance, useVariantAvailability } from '@/hook/inventory.hook';
import { useVariantNames } from '@/hook/product.hook';
import type { Branch } from '@/types/business.type';

function BranchBalance({ branch, variantId }: { branch: Branch; variantId: string }) {
  const { data: stock, isPending, error, refetch } = useStockBalance(branch.id, variantId);

  return (
    <Card title={`Stock at ${branch.name}`}>
      {isPending && <Loading />}
      {!stock && error && <ErrorState error={error} onRetry={() => void refetch()} className="p-5 text-[var(--portal-danger)]" />}
      {stock && <Details items={[['On hand', stock.quantityOnHand], ['Reserved', stock.quantityReserved], ['Damaged', stock.quantityDamaged], ['Available', stock.quantityAvailable], ['Low-stock level', stock.lowStockThreshold], ['Last changed', dateTime(stock.updatedAt)]]} />}
    </Card>
  );
}

export default function VariantStockPage() {
  const { variantId } = useParams<{ variantId: string }>();
  const { selectedBranch } = usePortalAccess();
  const variantName = useVariantNames();
  const availability = useVariantAvailability(variantId);

  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <PageHeader eyebrow="Inventory" title={variantName(variantId)} back={{ href: '/portal/inventory', label: 'Back to inventory' }} />
      {selectedBranch && <BranchBalance branch={selectedBranch} variantId={variantId} />}
      <Card title="Availability by branch" description={availability.data && `${availability.data.quantityAvailable} available in total`}>
        <DataTable
          {...tableState(availability)}
          columns={['Branch', 'On hand', 'Reserved', 'Damaged', 'Available']}
          empty="No active branches."
          pageSize={20}
          rows={(availability.data?.branches ?? []).map((row) => ({ key: row.branch.id, cells: [row.branch.name, row.quantityOnHand, row.quantityReserved, row.quantityDamaged, <span key="available" className="font-semibold">{row.quantityAvailable}</span>] }))}
        />
      </Card>
      {selectedBranch ? <LedgerCard key={selectedBranch.id} branchId={selectedBranch.id} variantId={variantId} /> : <Message>Select a branch from the header to see its stock movements.</Message>}
    </div>
  );
}
