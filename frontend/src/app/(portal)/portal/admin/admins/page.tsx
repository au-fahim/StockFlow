'use client';

import Link from 'next/link';
import { useState } from 'react';
import AddAdminForm from '@/components/forms/AddAdminForm';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import ReasonDialog from '@/components/portal/ReasonDialog';
import { actionClass, Badge, Card, DataTable, dateTime, PageHeader, tableState } from '@/components/portal/ui';
import { useChangeAdmin, useMembers, useSuspendAdmin } from '@/hook/member.hook';
import { confirmAction } from '@/libs/confirm';
import type { BusinessMember } from '@/types/member.type';

export default function AdminsPage() {
  const { membership } = usePortalAccess();
  const admins = useMembers({ role: 'ADMIN' });
  const changeAdmin = useChangeAdmin();
  const suspend = useSuspendAdmin();
  const [suspending, setSuspending] = useState<BusinessMember | null>(null);
  const busy = changeAdmin.isPending || suspend.isPending;

  const confirmChange = async (member: BusinessMember, change: 'demote' | 'deactivate' | 'remove', question: string, action: string) => {
    if (await confirmAction(question, action, true)) changeAdmin.mutate({ member, change });
  };

  const actions = (member: BusinessMember) => {
    if (member.id === membership?.id) return <span className="text-xs text-[var(--portal-muted)]">This is you</span>;
    const { name } = member.user;
    return (
      <div className="flex flex-wrap gap-1.5">
        {member.status === 'ACTIVE' && (
          <>
            <button type="button" className={actionClass} disabled={busy} onClick={() => void confirmChange(member, 'demote', `Change ${name} from Admin to Manager? They will need a branch assignment.`, 'Make Manager')}>Make Manager</button>
            <button type="button" className={actionClass} disabled={busy} onClick={() => setSuspending(member)}>Suspend</button>
            <button type="button" className={actionClass} disabled={busy} onClick={() => void confirmChange(member, 'deactivate', `Deactivate ${name}? They will lose Admin access.`, 'Deactivate')}>Deactivate</button>
          </>
        )}
        {member.status === 'SUSPENDED' && <button type="button" className={actionClass} disabled={busy} onClick={() => changeAdmin.mutate({ member, change: 'reactivate' })}>Reactivate</button>}
        {member.status !== 'REMOVED' && <button type="button" className={`${actionClass} text-red-700!`} disabled={busy} onClick={() => void confirmChange(member, 'remove', `Remove ${name} from this business? To give access back you must add them again.`, 'Remove')}>Remove</button>}
      </div>
    );
  };

  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <PageHeader eyebrow="Admin management" title="Admins" description="Admins can manage every branch. A business must always keep at least one active Admin." />
      <Card title="Add an Admin" description="The person must already have an account."><AddAdminForm /></Card>
      <Card title="Admin accounts">
        <DataTable
          {...tableState(admins)}
          columns={['Admin', 'Status', 'Joined', 'Actions']}
          empty="No Admin accounts found."
          pageSize={20}
          rows={(admins.data ?? []).map((member) => ({
            key: member.id,
            cells: [
              <span key="name"><Link href={`/portal/admin/team/${member.id}`} className="font-semibold text-[var(--portal-ink)] hover:underline">{member.user.name}</Link><span className="mt-1 block text-xs text-[var(--portal-muted)]">{member.user.email}</span></span>,
              <Badge key="status" value={member.status} />,
              dateTime(member.joinedAt),
              actions(member),
            ],
          }))}
        />
      </Card>
      {suspending && (
        <ReasonDialog
          title={`Suspend ${suspending.user.name}`}
          description="They lose access to the whole business until an Admin reactivates them."
          busy={suspend.isPending}
          onClose={() => setSuspending(null)}
          onSubmit={(reason) => suspend.mutate({ member: { id: suspending.id, name: suspending.user.name }, reason }, { onSuccess: () => setSuspending(null) })}
        />
      )}
    </div>
  );
}
