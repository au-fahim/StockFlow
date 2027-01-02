'use client';

import { useState } from 'react';
import { UserPlus, UsersRound } from 'lucide-react';
import TeamAccountForm from '@/components/forms/TeamAccountForm';
import TeamTable from '@/components/portal/TeamTable';
import ErrorState from '@/components/shared/ErrorState';
import { Loading } from '@/components/ui/States';
import { useMembers } from '@/hook/member.hook';

export default function TeamPage() {
  const everyone = useMembers();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<'ALL' | 'MANAGER' | 'STAFF'>('ALL');

  const query = search.trim().toLowerCase();
  const members = everyone.data?.filter((member) => member.role !== 'ADMIN');
  const visible = members?.filter((member) => (role === 'ALL' || member.role === role) && `${member.user.name} ${member.user.email}`.toLowerCase().includes(query));

  return (
    <div className="mx-auto w-full max-w-[1440px]">
      <div className="mb-7">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--portal-green)]">Admin management</p>
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--portal-ink)] sm:text-4xl">Team accounts</h1>
        <p className="mt-2 text-sm text-[var(--portal-muted)]">Create and manage Manager and Staff memberships for this business.</p>
      </div>

      <section className="mb-6 rounded-2xl border bg-card p-5 sm:p-6" aria-labelledby="create-member-title">
        <div className="mb-5 flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-xl bg-[var(--portal-green-soft)] text-[var(--portal-ink)]"><UserPlus size={18} aria-hidden="true" /></span>
          <div><h2 id="create-member-title" className="font-semibold text-[var(--portal-ink)]">Create a team account</h2><p className="mt-0.5 text-xs text-[var(--portal-muted)]">The backend creates the display name from the email address.</p></div>
        </div>
        <TeamAccountForm />
        <p className="mt-3 text-xs leading-5 text-[var(--portal-muted)]">The backend requires a new email address for this business and an 8–72 character password. Assign the account to a branch from the Branches section after creation.</p>
      </section>

      <section className="overflow-hidden rounded-2xl border bg-card" aria-labelledby="team-list-title">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-xl bg-[var(--portal-green-soft)] text-[var(--portal-ink)]"><UsersRound size={18} aria-hidden="true" /></span>
            <div><h2 id="team-list-title" className="font-semibold text-[var(--portal-ink)]">Managers and Staff</h2><p className="text-xs text-[var(--portal-muted)]">{members?.length ?? 0} memberships</p></div>
          </div>
          <div className="flex flex-wrap gap-2">
            <label className="sr-only" htmlFor="team-search">Search team members</label>
            <input id="team-search" className="w-44 rounded-xl border px-3 py-2 text-sm" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or email" />
            <label className="sr-only" htmlFor="team-role">Filter by role</label>
            <select id="team-role" className="rounded-xl border bg-card px-3 py-2 text-sm" value={role} onChange={(event) => setRole(event.target.value as typeof role)}><option value="ALL">All roles</option><option value="MANAGER">Managers</option><option value="STAFF">Staff</option></select>
          </div>
        </div>
        {everyone.isPending && <Loading label="Loading team members…" />}
        {everyone.isError && !everyone.data && <ErrorState error={everyone.error} onRetry={() => void everyone.refetch()} className="p-5 text-[var(--portal-danger)] sm:px-6" />}
        {visible?.length === 0 && <div className="px-6 py-12 text-center"><h3 className="font-semibold text-[var(--portal-ink)]">No matching team accounts</h3><p className="mt-1 text-sm text-[var(--portal-muted)]">Create a Manager or Staff account to get started.</p></div>}
        {visible && visible.length > 0 && <TeamTable members={visible} filter={`${role} ${query}`} />}
      </section>
    </div>
  );
}
