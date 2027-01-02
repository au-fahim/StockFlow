'use client';

import { useState } from 'react';
import { Building2, Plus, RotateCw } from 'lucide-react';
import BranchForm from '@/components/forms/BranchForm';
import BranchTable from '@/components/portal/BranchTable';
import ErrorState from '@/components/shared/ErrorState';
import { Loading } from '@/components/ui/States';
import { useBranches } from '@/hook/branch.hook';
import type { BranchStatus } from '@/types/business.type';

export default function BranchesPage() {
  const branches = useBranches();
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'ALL' | BranchStatus>('ALL');

  const visible = branches.data?.filter((branch) => filter === 'ALL' || branch.status === filter);
  const editing = branches.data?.find((branch) => branch.id === editingId);

  return (
    <div className="mx-auto w-full max-w-[1440px]">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--portal-green)]">Admin management</p>
          <h1 className="text-3xl font-semibold tracking-tight text-[var(--portal-ink)] sm:text-4xl">Branches</h1>
          <p className="mt-2 text-sm text-[var(--portal-muted)]">Create branches and manage their active status and assignments.</p>
        </div>
        <button type="button" onClick={() => setShowCreate((open) => !open)} className="inline-flex items-center gap-2 rounded-xl bg-[var(--portal-solid)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--portal-solid-hover)]">
          <Plus size={17} aria-hidden="true" /> {showCreate ? 'Close form' : 'Add branch'}
        </button>
      </div>

      {showCreate && (
        <section className="mb-6 rounded-2xl border bg-card p-5 sm:p-6" aria-labelledby="create-branch-title">
          <h2 id="create-branch-title" className="mb-4 text-base font-semibold text-[var(--portal-ink)]">New branch</h2>
          <BranchForm branch={null} onSaved={() => setShowCreate(false)} />
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border bg-card" aria-labelledby="branch-list-title">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-xl bg-[var(--portal-green-soft)] text-[var(--portal-ink)]"><Building2 size={18} aria-hidden="true" /></span>
            <div>
              <h2 id="branch-list-title" className="font-semibold text-[var(--portal-ink)]">Branch directory</h2>
              <p className="text-xs text-[var(--portal-muted)]">{branches.data?.length ?? 0} total</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <label className="sr-only" htmlFor="branch-status-filter">Filter branches by status</label>
            <select id="branch-status-filter" value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)} className="rounded-xl border bg-card px-3 py-2 text-sm">
              <option value="ALL">All statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
            </select>
            <button type="button" disabled={branches.isFetching} onClick={() => void branches.refetch()} aria-label="Refresh branches" className="flex size-9 items-center justify-center rounded-xl border text-[var(--portal-muted)] hover:bg-[var(--portal-canvas)]"><RotateCw size={16} aria-hidden="true" className={branches.isFetching ? 'motion-safe:animate-spin' : ''} /></button>
          </div>
        </div>
        {!visible && branches.error && <ErrorState error={branches.error} onRetry={() => void branches.refetch()} className="p-5 text-[var(--portal-danger)] sm:px-6" />}
        {!visible && !branches.error && <Loading label="Loading branches…" />}
        {visible?.length === 0 && (
          <div className="px-6 py-12 text-center">
            <h3 className="font-semibold text-[var(--portal-ink)]">No branches found</h3>
            <p className="mt-1 text-sm text-[var(--portal-muted)]">Create a branch to start setting up your locations.</p>
          </div>
        )}
        {visible && visible.length > 0 && <BranchTable branches={visible} filter={filter} onEdit={({ id }) => setEditingId((open) => (open === id ? null : id))} />}
      </section>

      {editing && (
        <section className="mt-4 rounded-2xl border bg-card p-5 sm:p-6" aria-labelledby="edit-branch-title">
          <h2 id="edit-branch-title" className="mb-4 text-base font-semibold text-[var(--portal-ink)]">Edit branch</h2>
          <BranchForm key={editing.id} branch={editing} onCancel={() => setEditingId(null)} onSaved={() => setEditingId(null)} />
        </section>
      )}
    </div>
  );
}
