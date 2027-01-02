'use client';

import Link from 'next/link';
import { useState } from 'react';
import ReasonDialog from '@/components/portal/ReasonDialog';
import StatusPill from '@/components/portal/StatusPill';
import { Pager } from '@/components/portal/ui';
import { useReactivateMember, useSuspendMember } from '@/hook/member.hook';
import { usePaging } from '@/hook/paging.hook';
import type { BusinessMember } from '@/types/member.type';
import { pageOf } from '@/utils/pages';

const PAGE_SIZE = 20;

const action = 'rounded-lg border px-2.5 py-2 text-xs font-semibold hover:bg-[var(--portal-canvas)] disabled:opacity-50';

const target = ({ id, user }: BusinessMember) => ({ id, name: user.name });

/** `filter` names the search behind the list, so another search opens its first page. */
export default function TeamTable({ members, filter }: { members: BusinessMember[]; filter: string }) {
  const { page, goTo } = usePaging(filter);
  const shown = pageOf(members, page, PAGE_SIZE);
  const suspend = useSuspendMember();
  const reactivate = useReactivateMember();
  const [suspending, setSuspending] = useState<BusinessMember | null>(null);

  const actions = (member: BusinessMember) => {
    if (member.status === 'ACTIVE') return <button type="button" onClick={() => setSuspending(member)} className={action}>Suspend</button>;
    if (member.status !== 'SUSPENDED') return <span className="text-xs text-[var(--portal-muted)]">No action</span>;
    const saving = reactivate.isPending && reactivate.variables.member.id === member.id;
    return <button type="button" disabled={saving} onClick={() => reactivate.mutate({ member: target(member), branchId: null })} className={action}>{saving ? 'Saving…' : 'Reactivate'}</button>;
  };

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-[var(--portal-canvas)] text-xs uppercase tracking-wide text-[var(--portal-muted)]">
            <tr><th className="px-6 py-3 font-semibold">Member</th><th className="px-4 py-3 font-semibold">Role</th><th className="px-4 py-3 font-semibold">Membership</th><th className="px-4 py-3 font-semibold">Branch assignments</th><th className="px-4 py-3 font-semibold">Admin actions</th></tr>
          </thead>
          <tbody>
            {shown.data.map((member) => (
              <tr key={member.id} className="border-t align-top">
                <td data-label="Member" className="px-6 py-4"><Link href={`/portal/admin/team/${member.id}`} className="font-semibold text-[var(--portal-text)] hover:underline">{member.user.name}</Link><p className="mt-1 text-xs text-[var(--portal-muted)]">{member.user.email}</p></td>
                <td data-label="Role" className="px-4 py-4"><span className="rounded-full bg-[var(--portal-green-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--portal-ink)]">{member.role}</span></td>
                <td data-label="Membership" className="px-4 py-4"><StatusPill status={member.status} tone="bg-emerald-50 text-emerald-800" /></td>
                <td data-label="Branch assignments" className="px-4 py-4 text-[var(--portal-muted)]">{member.assignments.filter(({ status }) => status === 'ACTIVE').length} active</td>
                <td data-label="Admin actions" className="px-4 py-3">{actions(member)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager meta={shown.meta} onPage={goTo} />
      {suspending && (
        <ReasonDialog
          title={`Suspend ${suspending.user.name}`}
          description="This suspends the member across the business. To suspend at one branch only, open the member."
          busy={suspend.isPending}
          onClose={() => setSuspending(null)}
          onSubmit={(reason) => suspend.mutate({ member: target(suspending), reason }, { onSuccess: () => setSuspending(null) })}
        />
      )}
    </>
  );
}
