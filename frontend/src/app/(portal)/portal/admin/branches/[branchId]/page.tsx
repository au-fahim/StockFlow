'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, UserRoundPlus } from 'lucide-react';
import AssignMemberForm from '@/components/forms/AssignMemberForm';
import BranchAssignments from '@/components/portal/BranchAssignments';
import ErrorState from '@/components/shared/ErrorState';
import { Loading } from '@/components/ui/States';
import { useBranch } from '@/hook/branch.hook';
import { useBranchTeam, useMembers } from '@/hook/member.hook';
import type { Branch } from '@/types/business.type';
import type { BranchTeamAssignment, BusinessMember } from '@/types/member.type';

const box = 'rounded-xl border bg-card p-5';

function AssignMember({ branch, members, team }: { branch: Branch; members: BusinessMember[]; team: BranchTeamAssignment[] }) {
  const assigned = new Set(team.filter(({ status }) => status === 'ACTIVE').map(({ businessMemberId }) => businessMemberId));
  const free = members.filter(({ id, role }) => role !== 'ADMIN' && !assigned.has(id));
  if (branch.status !== 'ACTIVE') return <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">Reactivate this branch before adding assignments.</p>;
  if (!free.length) return <p className="rounded-xl bg-[var(--portal-canvas)] px-4 py-3 text-sm text-[var(--portal-muted)]">There are no unassigned active Manager or Staff memberships. Create a team account first or review existing assignments.</p>;
  return <AssignMemberForm branchId={branch.id} members={free} />;
}

export default function BranchAssignmentsPage() {
  const { branchId } = useParams<{ branchId: string }>();
  const branch = useBranch(branchId);
  const team = useBranchTeam(branchId);
  const members = useMembers({ status: 'ACTIVE' });
  const ready = branch.data && team.data && members.data;
  const queries = [branch, team, members];
  const error = queries.find((query) => query.error)?.error;

  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <Link href="/portal/admin/branches" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[var(--portal-muted)] hover:text-[var(--portal-ink)]"><ArrowLeft size={16} aria-hidden="true" />Back to branches</Link>
      {!ready && error && <ErrorState error={error} onRetry={() => queries.forEach((query) => { if (query.isError) void query.refetch(); })} className={`${box} text-[var(--portal-danger)]`} />}
      {!ready && !error && <Loading label="Loading branch…" className={box} />}
      {ready && (
        <>
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--portal-green)]">Branch assignments</p>
              <h1 className="text-3xl font-semibold tracking-tight text-[var(--portal-ink)] sm:text-4xl">{branch.data.name}</h1>
              <p className="mt-2 text-sm text-[var(--portal-muted)]">Code {branch.data.code} · {branch.data.status.toLowerCase()}</p>
            </div>
            <span className="rounded-full bg-[var(--portal-green-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--portal-ink)]">Admin controls</span>
          </div>

          <section className="mb-6 rounded-2xl border bg-card p-5 sm:p-6" aria-labelledby="assign-member-title">
            <div className="mb-4 flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-xl bg-[var(--portal-green-soft)] text-[var(--portal-ink)]"><UserRoundPlus size={18} aria-hidden="true" /></span>
              <div>
                <h2 id="assign-member-title" className="font-semibold text-[var(--portal-ink)]">Assign a Manager or Staff member</h2>
                <p className="mt-0.5 text-xs text-[var(--portal-muted)]">Only active memberships can be assigned. A member can work at multiple branches.</p>
              </div>
            </div>
            <AssignMember branch={branch.data} members={members.data} team={team.data} />
          </section>

          <section className="overflow-hidden rounded-2xl border bg-card" aria-labelledby="assignment-list-title">
            <div className="border-b px-5 py-4 sm:px-6">
              <h2 id="assignment-list-title" className="font-semibold text-[var(--portal-ink)]">Assignment history</h2>
              <p className="mt-1 text-xs text-[var(--portal-muted)]">Active and ended assignments are retained for history.</p>
            </div>
            <BranchAssignments assignments={team.data} />
          </section>
        </>
      )}
    </div>
  );
}
