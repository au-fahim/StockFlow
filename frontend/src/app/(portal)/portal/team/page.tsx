'use client';

import { useState } from 'react';
import BranchSuspensionDialog from '@/components/portal/BranchSuspensionDialog';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { actionClass, Badge, Card, DataTable, dateTime, label, Message, Modal, PageHeader, tableState } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import { Empty, Loading } from '@/components/ui/States';
import { useBranchTeam, useReactivateMember, useSuspensions } from '@/hook/member.hook';
import { isCurrentSuspension } from '@/libs/suspension';
import type { Branch } from '@/types/business.type';

interface Member {
  id: string;
  name: string;
}

function SuspensionList({ member, onLifted }: { member: Member; onLifted: () => void }) {
  const suspensions = useSuspensions(member.id);
  const reactivate = useReactivateMember();
  if (suspensions.isPending) return <Loading label="Loading suspensions…" className="py-2" />;
  if (!suspensions.data) return <ErrorState error={suspensions.error} onRetry={() => void suspensions.refetch()} className="text-red-700" />;
  if (!suspensions.data.length) return <Empty>No suspensions at your branches.</Empty>;
  return (
    <ul className="divide-y">
      {suspensions.data.map((item) => {
        const current = isCurrentSuspension(item);
        return (
          <li key={item.id} className="flex items-start justify-between gap-3 py-3 text-sm">
            <div>
              <p className="font-semibold">{item.branch?.name ?? 'Whole business'}</p>
              <p>{item.reason}</p>
              <p className="mt-1 text-xs text-[var(--portal-muted)]">{dateTime(item.startsAt)} – {item.endsAt ? dateTime(item.endsAt) : 'until reactivated'}</p>
            </div>
            {current && item.branchId
              ? <button type="button" className={actionClass} disabled={reactivate.isPending} onClick={() => reactivate.mutate({ member, branchId: item.branchId }, { onSuccess: onLifted })}>Lift</button>
              : <Badge value={current ? 'ACTIVE' : item.status === 'REVOKED' ? 'REVOKED' : 'ENDED'} />}
          </li>
        );
      })}
    </ul>
  );
}

function BranchTeam({ branch, requireEnd }: { branch: Branch; requireEnd: boolean }) {
  const team = useBranchTeam(branch.id);
  const [suspending, setSuspending] = useState<Member | null>(null);
  const [viewing, setViewing] = useState<Member | null>(null);

  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <PageHeader eyebrow="Branch operations" title="Branch team" description={`People assigned to ${branch.name}. Managers can suspend Staff at this branch for a limited time.`} />
      <Card title="Active assignments">
        <DataTable
          {...tableState(team)}
          columns={['Member', 'Role', 'Assigned from', 'Until', 'Actions']}
          empty="Nobody is assigned to this branch."
          pageSize={20}
          rows={(team.data ?? []).filter((item) => item.status === 'ACTIVE').map(({ id, activeFrom, activeTo, businessMember: { user, role, status, id: memberId } }) => {
            const member = { id: memberId, name: user.name };
            return {
              key: id,
              cells: [
                <span key="name"><span className="font-semibold text-[var(--portal-ink)]">{user.name}</span><span className="mt-1 block text-xs text-[var(--portal-muted)]">{user.email}</span></span>,
                label(role),
                dateTime(activeFrom),
                activeTo ? dateTime(activeTo) : 'Ongoing',
                <div key="actions" className="flex flex-wrap gap-1.5">
                  <button type="button" className={actionClass} onClick={() => setViewing(member)}>Suspensions</button>
                  {role === 'STAFF' && status === 'ACTIVE' && <button type="button" className={actionClass} onClick={() => setSuspending(member)}>Suspend</button>}
                </div>,
              ],
            };
          })}
        />
      </Card>
      {suspending && <BranchSuspensionDialog member={suspending} branches={[branch]} requireEnd={requireEnd} onClose={() => setSuspending(null)} />}
      {viewing && <Modal title={`${viewing.name}: suspensions`} onClose={() => setViewing(null)}><SuspensionList member={viewing} onLifted={() => setViewing(null)} /></Modal>}
    </div>
  );
}

export default function BranchTeamPage() {
  const { membership, selectedBranch } = usePortalAccess();
  if (membership?.role !== 'ADMIN' && membership?.role !== 'MANAGER') return <Message>Only Managers and Admins can see the branch team.</Message>;
  if (!selectedBranch) return <Message>Select a branch from the header to see its team.</Message>;
  return <BranchTeam key={selectedBranch.id} branch={selectedBranch} requireEnd={membership.role === 'MANAGER'} />;
}
