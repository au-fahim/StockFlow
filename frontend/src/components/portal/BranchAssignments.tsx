'use client';

import StatusPill from '@/components/portal/StatusPill';
import { Pager } from '@/components/portal/ui';
import { Empty } from '@/components/ui/States';
import { useEndAssignment } from '@/hook/member.hook';
import { usePaging } from '@/hook/paging.hook';
import { confirmAction } from '@/libs/confirm';
import type { BranchTeamAssignment } from '@/types/member.type';
import { pageOf } from '@/utils/pages';

const PAGE_SIZE = 20;

const dateLabel = (value: string) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value));

export default function BranchAssignments({ assignments }: { assignments: BranchTeamAssignment[] }) {
  const end = useEndAssignment();
  const { page, goTo } = usePaging();
  const shown = pageOf(assignments, page, PAGE_SIZE);

  const confirmEnd = async ({ id, businessMember }: BranchTeamAssignment) => {
    if (await confirmAction(`End the assignment of ${businessMember.user.name} at this branch?`, 'End assignment', true)) end.mutate(id);
  };

  if (!assignments.length) return <Empty>No assignments for this branch yet.</Empty>;
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[700px] text-left text-sm">
          <thead className="bg-[var(--portal-canvas)] text-xs uppercase tracking-wide text-[var(--portal-muted)]">
            <tr><th className="px-6 py-3 font-semibold">Member</th><th className="px-4 py-3 font-semibold">Role</th><th className="px-4 py-3 font-semibold">Start</th><th className="px-4 py-3 font-semibold">End</th><th className="px-4 py-3 font-semibold">Status</th><th className="px-4 py-3 font-semibold">Action</th></tr>
          </thead>
          <tbody>
            {shown.data.map((assignment) => (
              <tr key={assignment.id} className="border-t">
                <td data-label="Member" className="px-6 py-4"><p className="font-semibold">{assignment.businessMember.user.name}</p><p className="mt-1 text-xs text-[var(--portal-muted)]">{assignment.businessMember.user.email}</p></td>
                <td data-label="Role" className="px-4 py-4 text-xs font-semibold text-[var(--portal-ink)]">{assignment.businessMember.role}</td>
                <td data-label="Start" className="px-4 py-4 text-xs text-[var(--portal-muted)]">{dateLabel(assignment.activeFrom)}</td>
                <td data-label="End" className="px-4 py-4 text-xs text-[var(--portal-muted)]">{assignment.activeTo ? dateLabel(assignment.activeTo) : 'Ongoing'}</td>
                <td data-label="Status" className="px-4 py-4"><StatusPill status={assignment.status} /></td>
                <td data-label="Action" className="px-4 py-3">
                  {assignment.status === 'ACTIVE'
                    ? <button type="button" disabled={end.isPending} onClick={() => void confirmEnd(assignment)} className="rounded-lg border px-2.5 py-2 text-xs font-semibold hover:bg-[var(--portal-canvas)] disabled:opacity-50">{end.isPending && end.variables === assignment.id ? 'Saving…' : 'End assignment'}</button>
                    : <span className="text-xs text-[var(--portal-muted)]">—</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager meta={shown.meta} onPage={goTo} />
    </>
  );
}
