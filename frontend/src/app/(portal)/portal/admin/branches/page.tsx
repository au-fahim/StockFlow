'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Building2, Plus, RotateCw } from 'lucide-react';
import BranchForm from '@/components/portal/BranchForm';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { api, type Branch } from '@/libs/api';
import { notify } from '@/libs/notify';
import { Loading } from '@/components/ui/States';

export default function BranchesPage() {
  const { business } = usePortalAccess();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmingDeactivate, setConfirmingDeactivate] = useState<Branch | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');

  const loadBranches = useCallback(async () => {
    if (!business) return;
    setLoading(true);
    setError('');
    try {
      const [active, inactive] = await Promise.all([
        api<Branch[]>(`/businesses/${business.id}/branches?status=ACTIVE`),
        api<Branch[]>(`/businesses/${business.id}/branches?status=INACTIVE`),
      ]);
      setBranches([...active, ...inactive]);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load branches.');
    } finally {
      setLoading(false);
    }
  }, [business]);

  useEffect(() => { void loadBranches(); }, [loadBranches]);

  const toggleStatus = async (branch: Branch) => {
    if (!business) return;
    setBusyId(branch.id);
    try {
      const action = branch.status === 'ACTIVE' ? 'deactivate' : 'reactivate';
      await api(`/businesses/${business.id}/branches/${branch.id}/${action}`, 'POST');
      notify.success(`${branch.name} was ${action}d.`);
      await loadBranches();
    } catch (actionError) {
      notify.error(actionError instanceof Error ? actionError.message : 'Could not update branch status.');
    } finally {
      setBusyId(null);
    }
  };

  const visibleBranches = branches.filter((branch) => filter === 'ALL' || branch.status === filter);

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

      {showCreate && business && (
        <section className="mb-6 rounded-2xl border bg-card p-5 sm:p-6" aria-labelledby="create-branch-title">
          <h2 id="create-branch-title" className="mb-4 text-base font-semibold text-[var(--portal-ink)]">New branch</h2>
          <BranchForm businessId={business.id} onSaved={() => { setShowCreate(false); void loadBranches(); }} />
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border bg-card" aria-labelledby="branch-list-title">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-xl bg-[var(--portal-green-soft)] text-[var(--portal-ink)]"><Building2 size={18} /></span>
            <div>
              <h2 id="branch-list-title" className="font-semibold text-[var(--portal-ink)]">Branch directory</h2>
              <p className="text-xs text-[var(--portal-muted)]">{branches.length} total</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <label className="sr-only" htmlFor="branch-status-filter">Filter branches by status</label>
            <select id="branch-status-filter" value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)} className="rounded-xl border bg-card px-3 py-2 text-sm">
              <option value="ALL">All statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
            </select>
            <button type="button" onClick={() => void loadBranches()} aria-label="Refresh branches" className="flex size-9 items-center justify-center rounded-xl border text-[var(--portal-muted)] hover:bg-[var(--portal-canvas)]"><RotateCw size={16} /></button>
          </div>
        </div>
        {error && <p className="mx-5 mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-[var(--portal-danger)] sm:mx-6" role="alert">{error}</p>}
        {loading ? (
          <Loading label="Loading branches…" />
        ) : visibleBranches.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <h3 className="font-semibold text-[var(--portal-ink)]">No branches found</h3>
            <p className="mt-1 text-sm text-[var(--portal-muted)]">Create a branch to start setting up your locations.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-[var(--portal-canvas)] text-xs uppercase tracking-wide text-[var(--portal-muted)]">
                <tr><th className="px-6 py-3 font-semibold">Branch</th><th className="px-4 py-3 font-semibold">Code</th><th className="px-4 py-3 font-semibold">Status</th><th className="px-4 py-3 font-semibold">Actions</th></tr>
              </thead>
              <tbody>
                {visibleBranches.map((branch) => (
                  <tr key={branch.id} className="border-t align-top">
                    <td data-label="Branch" className="px-6 py-4"><p className="font-semibold text-[var(--portal-text)]">{branch.name}</p><p className="mt-1 max-w-xs truncate text-xs text-[var(--portal-muted)]">{branch.address || 'No address set'}</p></td>
                    <td data-label="Code" className="px-4 py-4 font-mono text-xs text-[var(--portal-muted)]">{branch.code}</td>
                    <td data-label="Status" className="px-4 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${branch.status === 'ACTIVE' ? 'bg-[var(--portal-green-soft)] text-[var(--portal-ink)]' : 'bg-slate-100 text-slate-600'}`}>{branch.status}</span></td>
                    <td data-label="Actions" className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/portal/admin/branches/${branch.id}`} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-semibold text-[var(--portal-ink)] hover:bg-[var(--portal-green-soft)]">Assignments <ArrowRight size={13} /></Link>
                        <button type="button" onClick={() => setEditingId(editingId === branch.id ? null : branch.id)} className="rounded-lg border px-2.5 py-2 text-xs font-semibold hover:bg-[var(--portal-canvas)]">Edit</button>
                        {branch.status === 'ACTIVE' ? <button type="button" disabled={busyId === branch.id} onClick={() => setConfirmingDeactivate(branch)} className="rounded-lg border px-2.5 py-2 text-xs font-semibold hover:bg-[var(--portal-canvas)] disabled:opacity-50">Deactivate</button> : <button type="button" disabled={busyId === branch.id} onClick={() => void toggleStatus(branch)} className="rounded-lg border px-2.5 py-2 text-xs font-semibold hover:bg-[var(--portal-canvas)] disabled:opacity-50">{busyId === branch.id ? 'Saving…' : 'Reactivate'}</button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {confirmingDeactivate && (
        <section className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-5" aria-labelledby="deactivate-branch-title">
          <h2 id="deactivate-branch-title" className="font-semibold text-amber-950">Deactivate {confirmingDeactivate.name}?</h2>
          <p className="mt-1 text-sm leading-6 text-amber-900">This ends all active branch assignments. Reactivating the branch will not restore those assignments automatically.</p>
          <div className="mt-4 flex gap-2">
            <button type="button" disabled={busyId === confirmingDeactivate.id} onClick={() => { void toggleStatus(confirmingDeactivate); setConfirmingDeactivate(null); }} className="rounded-xl bg-[var(--portal-danger)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busyId === confirmingDeactivate.id ? 'Saving…' : 'Confirm deactivation'}</button>
            <button type="button" onClick={() => setConfirmingDeactivate(null)} className="rounded-xl border bg-card px-4 py-2.5 text-sm font-semibold">Cancel</button>
          </div>
        </section>
      )}
      {editingId && business && branches.find((branch) => branch.id === editingId) && (
        <section className="mt-4 rounded-2xl border bg-card p-5 sm:p-6" aria-labelledby="edit-branch-title">
          <h2 id="edit-branch-title" className="mb-4 text-base font-semibold text-[var(--portal-ink)]">Edit branch</h2>
          <BranchForm key={editingId} businessId={business.id} branch={branches.find((branch) => branch.id === editingId)} onCancel={() => setEditingId(null)} onSaved={() => { setEditingId(null); void loadBranches(); }} />
        </section>
      )}
    </div>
  );
}
