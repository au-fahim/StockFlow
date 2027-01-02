'use client';

import { useParams } from 'next/navigation';
import { useState } from 'react';
import AssignmentDatesForm from '@/components/forms/AssignmentDatesForm';
import BranchSuspensionDialog from '@/components/portal/BranchSuspensionDialog';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { actionClass, Badge, Card, DataTable, dateTime, Details, label, Modal, PageHeader, tableState } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import { Loading } from '@/components/ui/States';
import { useChangeAdmin, useEndAssignment, useMember, useMemberAssignments, useReactivateMember, useSuspensions } from '@/hook/member.hook';
import { confirmAction } from '@/libs/confirm';
import { isCurrentSuspension } from '@/libs/suspension';
import type { BusinessMember, MemberAssignment } from '@/types/member.type';

const box = 'mb-5 rounded-2xl border bg-card p-5';

function Assignments({ assignments }: { assignments: ReturnType<typeof useMemberAssignments> }) {
  const end = useEndAssignment();
  const [editing, setEditing] = useState<MemberAssignment | null>(null);

  const confirmEnd = async ({ id, branch }: MemberAssignment) => {
    if (await confirmAction(`End the assignment at ${branch.name}?`, 'End assignment', true)) end.mutate(id);
  };

  return (
    <Card title="Branch assignments" description="Ended assignments stay in the history.">
      <DataTable
        {...tableState(assignments)}
        columns={['Branch', 'From', 'Until', 'Status', 'Actions']}
        empty="No branch assignments yet."
        pageSize={10}
        rows={(assignments.data ?? []).map((item) => ({
          key: item.id,
          cells: [
            item.branch.name,
            dateTime(item.activeFrom),
            item.activeTo ? dateTime(item.activeTo) : 'Ongoing',
            <Badge key="status" value={item.status} />,
            item.status === 'ACTIVE' ? (
              <div key="actions" className="flex gap-1.5">
                <button type="button" className={actionClass} onClick={() => setEditing(item)}>Edit dates</button>
                <button type="button" className={actionClass} disabled={end.isPending} onClick={() => void confirmEnd(item)}>End</button>
              </div>
            ) : '—',
          ],
        }))}
      />
      {editing && (
        <Modal title="Edit assignment dates" description={editing.branch.name} onClose={() => setEditing(null)}>
          <AssignmentDatesForm assignment={editing} onSaved={() => setEditing(null)} />
        </Modal>
      )}
    </Card>
  );
}

function Suspensions({ member, suspensions }: { member: BusinessMember; suspensions: ReturnType<typeof useSuspensions> }) {
  const reactivate = useReactivateMember();
  const changeAdmin = useChangeAdmin();

  const lift = (branchId: string | null) => {
    if (member.role === 'ADMIN') changeAdmin.mutate({ member, change: 'reactivate' });
    else reactivate.mutate({ member: { id: member.id, name: member.user.name }, branchId });
  };

  return (
    <Card title="Suspension history">
      <DataTable
        {...tableState(suspensions)}
        columns={['Scope', 'Reason', 'Started', 'Ends', 'Status', 'Actions']}
        empty="This member has never been suspended."
        pageSize={10}
        rows={(suspensions.data ?? []).map((item) => {
          const current = isCurrentSuspension(item);
          return {
            key: item.id,
            cells: [
              item.branch?.name ?? 'Whole business',
              <span key="reason">{item.reason}{item.suspendedBy && <span className="mt-1 block text-xs text-[var(--portal-muted)]">By {item.suspendedBy.user.name}</span>}</span>,
              dateTime(item.startsAt),
              item.endsAt ? dateTime(item.endsAt) : 'Until reactivated',
              <Badge key="status" value={item.status === 'ACTIVE' && !current ? 'ENDED' : item.status} />,
              current ? <button key="action" type="button" className={actionClass} disabled={reactivate.isPending || changeAdmin.isPending} onClick={() => lift(item.branchId)}>Lift suspension</button> : '—',
            ],
          };
        })}
      />
    </Card>
  );
}

export default function MemberPage() {
  const { memberId } = useParams<{ memberId: string }>();
  const { membership } = usePortalAccess();
  // All three load at the same time, so the lists are passed down.
  const member = useMember(memberId);
  const assignments = useMemberAssignments(memberId);
  const suspensions = useSuspensions(memberId);
  const [suspending, setSuspending] = useState(false);

  const data = member.data;
  const activeBranches = [...new Map(assignments.data?.filter(({ status }) => status === 'ACTIVE').map(({ branch }) => [branch.id, branch])).values()];
  const canSuspend = data?.status === 'ACTIVE' && data.role !== 'ADMIN' && data.id !== membership?.id && activeBranches.length > 0;
  const back = data?.role === 'ADMIN' ? { href: '/portal/admin/admins', label: 'Back to Admins' } : { href: '/portal/admin/team', label: 'Back to team' };

  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <PageHeader eyebrow="Team member" title={data?.user.name ?? 'Member'} back={back}>
        {canSuspend && <button type="button" className={actionClass} onClick={() => setSuspending(true)}>Suspend at a branch</button>}
      </PageHeader>
      {member.isPending && <Loading label="Loading member…" />}
      {member.isError && !data && <ErrorState error={member.error} onRetry={() => void member.refetch()} className={`${box} text-red-700`} />}
      {data && (
        <>
          <Card title="Membership">
            <Details items={[['Email', data.user.email], ['Phone', data.user.phone], ['Role', label(data.role)], ['Status', <Badge key="status" value={data.status} />], ['Joined', dateTime(data.joinedAt)]]} />
          </Card>
          <Assignments assignments={assignments} />
          <Suspensions member={data} suspensions={suspensions} />
        </>
      )}
      {suspending && data && <BranchSuspensionDialog member={{ id: data.id, name: data.user.name }} branches={activeBranches} requireEnd={false} onClose={() => setSuspending(false)} />}
    </div>
  );
}
