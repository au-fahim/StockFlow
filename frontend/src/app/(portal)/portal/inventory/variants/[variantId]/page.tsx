'use client';

import { useParams } from 'next/navigation';
import LedgerCard from '@/components/portal/LedgerCard';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { Card, DataTable, dateTime, Details, Message, PageHeader } from '@/components/portal/ui';
import { useRemote } from '@/hook/useRemote';
import { useVariantNames } from '@/hook/useVariantNames';
import type { InventoryRecord, VariantAvailability } from '@/libs/api';
import { Loading } from '@/components/ui/States';

export default function VariantStockPage() {
  const { variantId } = useParams<{ variantId: string }>();
  const { business, selectedBranch } = usePortalAccess();
  const variantName = useVariantNames(business?.id);
  const base = business ? `/businesses/${business.id}` : null;
  const branchPath = base && selectedBranch ? `${base}/branches/${selectedBranch.id}` : null;
  const balance = useRemote<Omit<InventoryRecord, 'product' | 'variant'>>(branchPath && `${branchPath}/inventory/${variantId}`);
  const availability = useRemote<VariantAvailability>(base && `${base}/inventory/variants/${variantId}/availability`);
  const stock = balance.data;
  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <PageHeader eyebrow="Inventory" title={variantName(variantId)} back={{ href: '/portal/inventory', label: 'Back to inventory' }} />
      {selectedBranch && (
        <Card title={`Stock at ${selectedBranch.name}`}>
          {balance.loading && <Loading label="Loading…" />}
          {balance.error && <p role="alert" className="p-5 text-sm text-red-700">{balance.error}</p>}
          {stock && <Details items={[['On hand', stock.quantityOnHand], ['Reserved', stock.quantityReserved], ['Damaged', stock.quantityDamaged], ['Available', stock.quantityAvailable], ['Low-stock level', stock.lowStockThreshold], ['Last changed', dateTime(stock.updatedAt)]]} />}
        </Card>
      )}
      <Card title="Availability by branch" description={availability.data ? `${availability.data.quantityAvailable} available in total` : undefined}>
        <DataTable
          columns={['Branch', 'On hand', 'Reserved', 'Damaged', 'Available']}
          loading={availability.loading}
          error={availability.error}
          empty="No active branches."
          rows={(availability.data?.branches ?? []).map((row) => ({ key: row.branch.id, cells: [row.branch.name, row.quantityOnHand, row.quantityReserved, row.quantityDamaged, <span key="available" className="font-semibold">{row.quantityAvailable}</span>] }))}
        />
      </Card>
      {branchPath ? <LedgerCard key={branchPath} path={`${branchPath}/inventory-ledger`} variantId={variantId} /> : <Message>Select a branch from the header to see its stock movements.</Message>}
    </div>
  );
}
