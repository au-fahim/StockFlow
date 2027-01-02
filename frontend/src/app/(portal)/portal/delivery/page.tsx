'use client';

import { useState } from 'react';
import DeliveryPolicyForm from '@/components/forms/DeliveryPolicyForm';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { actionClass, Badge, Card, DataTable, dateTime, label, Message, Modal, money, PageHeader, primaryClass, tableState } from '@/components/portal/ui';
import { useDeactivateDeliveryPolicy, useDeliveryPolicies } from '@/hook/delivery.hook';
import { confirmAction } from '@/libs/confirm';
import type { Branch } from '@/types/business.type';
import type { DeliveryPolicy } from '@/types/delivery.type';

const schedule = ({ startsAt, endsAt }: DeliveryPolicy) =>
  startsAt || endsAt ? `${startsAt ? dateTime(startsAt) : 'Now'} – ${endsAt ? dateTime(endsAt) : 'no end'}` : 'Always';

function DeliveryPolicies({ branch, branches }: { branch: Branch | null; branches: Branch[] }) {
  const branchId = branch?.id ?? null;
  const policies = useDeliveryPolicies(branchId);
  const deactivate = useDeactivateDeliveryPolicy(branchId);
  const [editing, setEditing] = useState<DeliveryPolicy | 'new' | null>(null);
  const policy = editing === 'new' ? null : editing;

  const confirmDeactivate = async ({ id, name }: DeliveryPolicy) => {
    if (await confirmAction(`Deactivate “${name}”?`, 'Deactivate', true)) deactivate.mutate(id);
  };

  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <PageHeader eyebrow="Online orders" title="Delivery policies" description="Checkout uses the most specific active policy. A branch policy always wins over a business-wide one. Without a matching policy, customers cannot choose delivery.">
        <button type="button" className={primaryClass} onClick={() => setEditing('new')}>Add policy</button>
      </PageHeader>
      <Card title={branch ? `${branch.name} policies` : 'All policies'} description={branch ? 'Business-wide policies also apply here but are not listed.' : 'Business-wide and branch policies'}>
        <DataTable
          {...tableState(policies)}
          columns={['Policy', 'Applies to', 'Area', 'Fee', 'Schedule', 'Status', 'Actions']}
          empty="No delivery policies yet."
          pageSize={20}
          rows={(policies.data ?? []).map((item) => ({
            key: item.id,
            cells: [
              <span key="name" className="font-semibold">{item.name}</span>,
              item.branch?.name ?? (item.branchId ? branch?.name : 'Whole business'),
              item.areaType === 'ALL' ? 'Everywhere' : `${label(item.areaType)}: ${item.areaValue}`,
              money(item.fee),
              schedule(item),
              <Badge key="status" value={item.isActive ? 'ACTIVE' : 'INACTIVE'} />,
              <div key="actions" className="flex gap-1.5">
                <button type="button" className={actionClass} onClick={() => setEditing(item)}>Edit</button>
                {item.isActive && <button type="button" className={actionClass} disabled={deactivate.isPending} onClick={() => void confirmDeactivate(item)}>Deactivate</button>}
              </div>,
            ],
          }))}
        />
      </Card>
      {editing && (
        <Modal title={policy ? 'Edit delivery policy' : 'Add delivery policy'} onClose={() => setEditing(null)}>
          <DeliveryPolicyForm policy={policy} branchId={branchId} branches={branches} onSaved={() => setEditing(null)} />
        </Modal>
      )}
    </div>
  );
}

export default function DeliveryPage() {
  const { branches, membership, selectedBranch } = usePortalAccess();
  if (membership?.role === 'STAFF') return <Message>Only Managers and Admins can manage delivery policies.</Message>;
  // Admins without a selected branch work on the whole business; everyone else on one branch.
  if (!selectedBranch && membership?.role !== 'ADMIN') return <Message>Select a branch from the header to see its delivery policies.</Message>;
  return <DeliveryPolicies key={selectedBranch?.id} branch={selectedBranch} branches={branches} />;
}
