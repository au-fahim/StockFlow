'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, UserRoundPlus, UsersRound } from 'lucide-react';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { api, type Branch, type BranchAssignment, type BusinessMember } from '@/libs/api';
import { notify } from '@/libs/notify';

const dateLabel = (value: string) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value));

export default function BranchAssignmentsPage() {
  const params = useParams<{ branchId: string }>();
  const branchId = params.branchId;
  const { business } = usePortalAccess();
  const [branch, setBranch] = useState<Branch | null>(null);
  const [assignments, setAssignments] = useState<BranchAssignment[]>([]);
  const [members, setMembers] = useState<BusinessMember[]>([]);
  const [memberId, setMemberId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [endingId, setEndingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!business || !branchId) return;
    setLoading(true);
    setError('');
    try {
      const [branchResult, assignmentResult, memberResult] = await Promise.all([
        api<Branch>(`/businesses/${business.id}/branches/${branchId}`),
        api<BranchAssignment[]>(`/businesses/${business.id}/branches/${branchId}/assignments`),
        api<BusinessMember[]>(`/businesses/${business.id}/members?status=ACTIVE`),
      ]);
      setBranch(branchResult);
      setAssignments(assignmentResult);
      setMembers(memberResult.filter((member) => member.status === 'ACTIVE' && (member.role === 'MANAGER' || member.role === 'STAFF')));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load branch assignments.');
    } finally {
      setLoading(false);
    }
  }, [business, branchId]);

  useEffect(() => { void load(); }, [load]);

  const createAssignment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!business || !memberId) return;
    setSaving(true);
    try {
      await api(`/businesses/${business.id}/branches/${branchId}/assignments`, 'POST', { businessMemberId: memberId });
      setMemberId('');
      notify.success('Team member assigned to this branch.');
      await load();
    } catch (saveError) {
      notify.error(saveError instanceof Error ? saveError.message : 'Could not assign this team member.');
    } finally {
      setSaving(false);
    }
  };

  const endAssignment = async (assignmentId: string) => {
    if (!business) return;
    setEndingId(assignmentId);
    try {
      await api(`/businesses/${business.id}/branch-assignments/${assignmentId}/end`, 'POST');
      notify.success('Assignment ended.');
      await load();
    } catch (actionError) {
      notify.error(actionError instanceof Error ? actionError.message : 'Could not end this assignment.');
    } finally {
      setEndingId(null);
    }
  };

  const activeMemberIds = new Set(assignments.filter((assignment) => assignment.status === 'ACTIVE').map((assignment) => assignment.businessMemberId));
  const eligibleMembers = members.filter((member) => !activeMemberIds.has(member.id));

  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <Link href="/portal/admin/branches" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[var(--portal-muted)] hover:text-[var(--portal-ink)]"><ArrowLeft size={16} />Back to branches</Link>
      {loading ? <p className="rounded-xl border bg-card p-5 text-sm text-[var(--portal-muted)]" role="status">Loading branch…</p> : error && !branch ? <p className="rounded-xl border bg-card p-5 text-sm text-[var(--portal-danger)]" role="alert">{error}</p> : branch && (
        <>
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--portal-green)]">Branch assignments</p>
              <h1 className="text-3xl font-semibold tracking-tight text-[var(--portal-ink)] sm:text-4xl">{branch.name}</h1>
              <p className="mt-2 text-sm text-[var(--portal-muted)]">Code {branch.code} · {branch.status.toLowerCase()}</p>
            </div>
            <span className="rounded-full bg-[var(--portal-green-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--portal-ink)]">Admin controls</span>
          </div>

          <section className="mb-6 rounded-2xl border bg-card p-5 sm:p-6" aria-labelledby="assign-member-title">
            <div className="mb-4 flex items-center gap-3"><span className="flex size-9 items-center justify-center rounded-xl bg-[var(--portal-green-soft)] text-[var(--portal-ink)]"><UserRoundPlus size={18} /></span><div><h2 id="assign-member-title" className="font-semibold text-[var(--portal-ink)]">Assign a Manager or Staff member</h2><p className="mt-0.5 text-xs text-[var(--portal-muted)]">Only active memberships can be assigned. A member can work at multiple branches.</p></div></div>
            {branch.status !== 'ACTIVE' ? <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">Reactivate this branch before adding assignments.</p> : eligibleMembers.length === 0 ? <p className="rounded-xl bg-[var(--portal-canvas)] px-4 py-3 text-sm text-[var(--portal-muted)]">There are no unassigned active Manager or Staff memberships. Create a team account first or review existing assignments.</p> : (
              <form onSubmit={(event) => void createAssignment(event)} className="flex flex-col gap-3 sm:flex-row">
                <label htmlFor="member-assignment" className="sr-only">Team member</label>
                <select id="member-assignment" className="min-w-0 flex-1 rounded-xl border bg-card px-3.5 py-2.5 text-sm" value={memberId} onChange={(event) => setMemberId(event.target.value)} required>
                  <option value="">Choose a team member</option>
                  {eligibleMembers.filter((member) => member.role === 'MANAGER').length > 0 && <optgroup label="Managers">{eligibleMembers.filter((member) => member.role === 'MANAGER').map((member) => <option key={member.id} value={member.id}>{member.user.name} · {member.user.email}</option>)}</optgroup>}
                  {eligibleMembers.filter((member) => member.role === 'STAFF').length > 0 && <optgroup label="Staff">{eligibleMembers.filter((member) => member.role === 'STAFF').map((member) => <option key={member.id} value={member.id}>{member.user.name} · {member.user.email}</option>)}</optgroup>}
                </select>
                <button disabled={saving || !memberId || branch.status !== 'ACTIVE'} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--portal-solid)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--portal-solid-hover)] disabled:opacity-50"><UsersRound size={16} />{saving ? 'Assigning…' : 'Assign to branch'}</button>
              </form>
            )}
          </section>

          <section className="overflow-hidden rounded-2xl border bg-card" aria-labelledby="assignment-list-title">
            <div className="border-b px-5 py-4 sm:px-6"><h2 id="assignment-list-title" className="font-semibold text-[var(--portal-ink)]">Assignment history</h2><p className="mt-1 text-xs text-[var(--portal-muted)]">Active and ended assignments are retained for history.</p></div>
            {error && <p className="mx-5 mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-[var(--portal-danger)] sm:mx-6" role="alert">{error}</p>}
            {assignments.length === 0 ? <p className="px-6 py-10 text-center text-sm text-[var(--portal-muted)]">No assignments for this branch yet.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-sm">
                  <thead className="bg-[var(--portal-canvas)] text-xs uppercase tracking-wide text-[var(--portal-muted)]"><tr><th className="px-6 py-3 font-semibold">Member</th><th className="px-4 py-3 font-semibold">Role</th><th className="px-4 py-3 font-semibold">Start</th><th className="px-4 py-3 font-semibold">End</th><th className="px-4 py-3 font-semibold">Status</th><th className="px-4 py-3 font-semibold">Action</th></tr></thead>
                  <tbody>{assignments.map((assignment) => <tr key={assignment.id} className="border-t">
                    <td className="px-6 py-4"><p className="font-semibold">{assignment.businessMember?.user.name ?? 'Member'}</p><p className="mt-1 text-xs text-[var(--portal-muted)]">{assignment.businessMember?.user.email}</p></td>
                    <td className="px-4 py-4 text-xs font-semibold text-[var(--portal-ink)]">{assignment.businessMember?.role ?? '—'}</td>
                    <td className="px-4 py-4 text-xs text-[var(--portal-muted)]">{dateLabel(assignment.activeFrom)}</td>
                    <td className="px-4 py-4 text-xs text-[var(--portal-muted)]">{assignment.activeTo ? dateLabel(assignment.activeTo) : 'Ongoing'}</td>
                    <td className="px-4 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${assignment.status === 'ACTIVE' ? 'bg-[var(--portal-green-soft)] text-[var(--portal-ink)]' : 'bg-slate-100 text-slate-600'}`}>{assignment.status}</span></td>
                    <td className="px-4 py-3">{assignment.status === 'ACTIVE' ? <button type="button" disabled={endingId === assignment.id} onClick={() => void endAssignment(assignment.id)} className="rounded-lg border px-2.5 py-2 text-xs font-semibold hover:bg-[var(--portal-canvas)] disabled:opacity-50">{endingId === assignment.id ? 'Saving…' : 'End assignment'}</button> : <span className="text-xs text-[var(--portal-muted)]">—</span>}</td>
                  </tr>)}</tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
