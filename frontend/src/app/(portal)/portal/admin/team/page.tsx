'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { UserPlus, UsersRound } from 'lucide-react';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { api, type BusinessMember, type MembershipRole } from '@/libs/api';

const field = 'mt-1 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[var(--portal-text)] focus:border-[var(--portal-green)] focus:outline-none focus:ring-2 focus:ring-[var(--portal-green)]/15';

export default function TeamPage() {
  const { business } = usePortalAccess();
  const [members, setMembers] = useState<BusinessMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'MANAGER' | 'STAFF'>('ALL');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [suspendingId, setSuspendingId] = useState<string | null>(null);

  const loadMembers = useCallback(async () => {
    if (!business) return;
    setLoading(true);
    setError('');
    try {
      const rows = await api<BusinessMember[]>(`/businesses/${business.id}/members`);
      setMembers(rows.filter((member) => member.role === 'MANAGER' || member.role === 'STAFF'));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load team members.');
    } finally {
      setLoading(false);
    }
  }, [business]);

  useEffect(() => { void loadMembers(); }, [loadMembers]);

  const createMember = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!business) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await api(`/businesses/${business.id}/members`, 'POST', {
        email: String(form.get('email')).trim(),
        password: String(form.get('password')),
        role: String(form.get('role')) as MembershipRole,
      });
      formElement.reset();
      setNotice('Team account created. Its initial password should be shared securely with that person.');
      await loadMembers();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Could not create the account.');
    } finally {
      setSaving(false);
    }
  };

  const suspendMember = async (event: FormEvent<HTMLFormElement>, memberId: string) => {
    event.preventDefault();
    if (!business) return;
    const reason = String(new FormData(event.currentTarget).get('reason')).trim();
    setBusyId(memberId);
    setError('');
    try {
      await api(`/businesses/${business.id}/members/${memberId}/suspend`, 'POST', { reason });
      setSuspendingId(null);
      await loadMembers();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Could not suspend this membership.');
    } finally {
      setBusyId(null);
    }
  };

  const reactivateMember = async (memberId: string) => {
    if (!business) return;
    setBusyId(memberId);
    setError('');
    try {
      await api(`/businesses/${business.id}/members/${memberId}/reactivate`, 'POST', {});
      await loadMembers();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Could not reactivate this membership.');
    } finally {
      setBusyId(null);
    }
  };

  const visibleMembers = members.filter((member) => {
    const matchesRole = roleFilter === 'ALL' || member.role === roleFilter;
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || `${member.user.name} ${member.user.email}`.toLowerCase().includes(query);
    return matchesRole && matchesSearch;
  });

  return (
    <div className="mx-auto w-full max-w-[1440px]">
      <div className="mb-7">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--portal-green)]">Admin management</p>
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--portal-ink)] sm:text-4xl">Team accounts</h1>
        <p className="mt-2 text-sm text-[var(--portal-muted)]">Create and manage Manager and Staff memberships for this business.</p>
      </div>

      <section className="mb-6 rounded-2xl border bg-white p-5 sm:p-6" aria-labelledby="create-member-title">
        <div className="mb-5 flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-xl bg-[var(--portal-green-soft)] text-[var(--portal-ink)]"><UserPlus size={18} /></span>
          <div><h2 id="create-member-title" className="font-semibold text-[var(--portal-ink)]">Create a team account</h2><p className="mt-0.5 text-xs text-[var(--portal-muted)]">The backend creates the display name from the email address.</p></div>
        </div>
        <form onSubmit={createMember} className="grid gap-4 md:grid-cols-4">
          <label className="text-sm font-medium text-[var(--portal-text)] md:col-span-1">Email<input className={field} name="email" type="email" autoComplete="off" required /></label>
          <label className="text-sm font-medium text-[var(--portal-text)] md:col-span-1">Initial password<input className={field} name="password" type="password" minLength={8} maxLength={72} autoComplete="new-password" required /></label>
          <label className="text-sm font-medium text-[var(--portal-text)] md:col-span-1">Role<select className={field} name="role" defaultValue="STAFF"><option value="STAFF">Staff</option><option value="MANAGER">Manager</option></select></label>
          <div className="flex items-end"><button disabled={saving} className="w-full rounded-xl bg-[var(--portal-ink)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--portal-green)] disabled:opacity-50">{saving ? 'Creating…' : 'Create account'}</button></div>
        </form>
        <p className="mt-3 text-xs leading-5 text-[var(--portal-muted)]">The backend requires a new email address for this business and an 8–72 character password. Assign the account to a branch from the Branches section after creation.</p>
      </section>

      <section className="overflow-hidden rounded-2xl border bg-white" aria-labelledby="team-list-title">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3"><span className="flex size-9 items-center justify-center rounded-xl bg-[var(--portal-green-soft)] text-[var(--portal-ink)]"><UsersRound size={18} /></span><div><h2 id="team-list-title" className="font-semibold text-[var(--portal-ink)]">Managers and Staff</h2><p className="text-xs text-[var(--portal-muted)]">{members.length} memberships</p></div></div>
          <div className="flex flex-wrap gap-2">
            <label className="sr-only" htmlFor="team-search">Search team members</label><input id="team-search" className="w-44 rounded-xl border px-3 py-2 text-sm" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or email" />
            <label className="sr-only" htmlFor="team-role">Filter by role</label><select id="team-role" className="rounded-xl border bg-white px-3 py-2 text-sm" value={roleFilter} onChange={(event) => setRoleFilter(event.target.value as typeof roleFilter)}><option value="ALL">All roles</option><option value="MANAGER">Managers</option><option value="STAFF">Staff</option></select>
          </div>
        </div>
        {error && <p className="mx-5 mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-[var(--portal-danger)] sm:mx-6" role="alert">{error}</p>}
        {notice && <p className="mx-5 mt-4 rounded-xl bg-[var(--portal-green-soft)] px-4 py-3 text-sm text-[var(--portal-ink)] sm:mx-6" role="status">{notice}</p>}
        {loading ? <p className="p-6 text-sm text-[var(--portal-muted)]" role="status">Loading team members…</p> : visibleMembers.length === 0 ? (
          <div className="px-6 py-12 text-center"><h3 className="font-semibold text-[var(--portal-ink)]">No matching team accounts</h3><p className="mt-1 text-sm text-[var(--portal-muted)]">Create a Manager or Staff account to get started.</p></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-[var(--portal-canvas)] text-xs uppercase tracking-wide text-[var(--portal-muted)]"><tr><th className="px-6 py-3 font-semibold">Member</th><th className="px-4 py-3 font-semibold">Role</th><th className="px-4 py-3 font-semibold">Membership</th><th className="px-4 py-3 font-semibold">Branch assignments</th><th className="px-4 py-3 font-semibold">Admin actions</th></tr></thead>
              <tbody>
                {visibleMembers.map((member) => (
                  <tr key={member.id} className="border-t align-top">
                    <td className="px-6 py-4"><Link href={`/portal/admin/team/${member.id}`} className="font-semibold text-[var(--portal-text)] hover:underline">{member.user.name}</Link><p className="mt-1 text-xs text-[var(--portal-muted)]">{member.user.email}</p></td>
                    <td className="px-4 py-4"><span className="rounded-full bg-[var(--portal-green-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--portal-ink)]">{member.role}</span></td>
                    <td className="px-4 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${member.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>{member.status}</span></td>
                    <td className="px-4 py-4 text-[var(--portal-muted)]">{member.assignments.filter((assignment) => assignment.status === 'ACTIVE').length} active</td>
                    <td className="px-4 py-3">
                      {member.status === 'ACTIVE' ? (
                        <button type="button" onClick={() => setSuspendingId(suspendingId === member.id ? null : member.id)} className="rounded-lg border px-2.5 py-2 text-xs font-semibold hover:bg-[var(--portal-canvas)]">Suspend</button>
                      ) : member.status === 'SUSPENDED' ? (
                        <button type="button" disabled={busyId === member.id} onClick={() => void reactivateMember(member.id)} className="rounded-lg border px-2.5 py-2 text-xs font-semibold hover:bg-[var(--portal-canvas)] disabled:opacity-50">{busyId === member.id ? 'Saving…' : 'Reactivate'}</button>
                      ) : <span className="text-xs text-[var(--portal-muted)]">No action</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {suspendingId && (
          <form onSubmit={(event) => void suspendMember(event, suspendingId)} className="border-t bg-[var(--portal-canvas)] px-5 py-4 sm:px-6">
            <label htmlFor="suspension-reason" className="block text-sm font-semibold text-[var(--portal-text)]">Reason for suspension</label>
            <div className="mt-2 flex flex-wrap gap-2"><input id="suspension-reason" name="reason" className="min-w-56 flex-1 rounded-xl border bg-white px-3.5 py-2.5 text-sm" minLength={1} maxLength={1000} required /><button disabled={busyId === suspendingId} className="rounded-xl bg-[var(--portal-danger)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busyId === suspendingId ? 'Saving…' : 'Confirm suspension'}</button><button type="button" onClick={() => setSuspendingId(null)} className="rounded-xl border bg-white px-4 py-2.5 text-sm font-semibold">Cancel</button></div>
            <p className="mt-2 text-xs text-[var(--portal-muted)]">This suspends the member across the business. To suspend at one branch only, open the member.</p>
          </form>
        )}
      </section>
    </div>
  );
}
