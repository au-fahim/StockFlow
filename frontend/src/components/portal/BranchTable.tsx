'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import StatusPill from '@/components/portal/StatusPill';
import { useToggleBranch } from '@/hook/branch.hook';
import { confirmAction } from '@/libs/confirm';
import type { Branch } from '@/types/business.type';

const action = 'rounded-lg border px-2.5 py-2 text-xs font-semibold hover:bg-[var(--portal-canvas)] disabled:opacity-50';

export default function BranchTable({ branches, onEdit }: { branches: Branch[]; onEdit: (branch: Branch) => void }) {
  const toggle = useToggleBranch();

  const confirmDeactivate = async (branch: Branch) => {
    const question = `Deactivate ${branch.name}? This ends all active branch assignments. Reactivating the branch will not restore those assignments automatically.`;
    if (await confirmAction(question, 'Deactivate', true)) toggle.mutate(branch);
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[680px] text-left text-sm">
        <thead className="bg-[var(--portal-canvas)] text-xs uppercase tracking-wide text-[var(--portal-muted)]">
          <tr><th className="px-6 py-3 font-semibold">Branch</th><th className="px-4 py-3 font-semibold">Code</th><th className="px-4 py-3 font-semibold">Status</th><th className="px-4 py-3 font-semibold">Actions</th></tr>
        </thead>
        <tbody>
          {branches.map((branch) => {
            const saving = toggle.isPending && toggle.variables.id === branch.id;
            return (
              <tr key={branch.id} className="border-t align-top">
                <td data-label="Branch" className="px-6 py-4"><p className="font-semibold text-[var(--portal-text)]">{branch.name}</p><p className="mt-1 max-w-xs truncate text-xs text-[var(--portal-muted)]">{branch.address || 'No address set'}</p></td>
                <td data-label="Code" className="px-4 py-4 font-mono text-xs text-[var(--portal-muted)]">{branch.code}</td>
                <td data-label="Status" className="px-4 py-4"><StatusPill status={branch.status} /></td>
                <td data-label="Actions" className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/portal/admin/branches/${branch.id}`} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-semibold text-[var(--portal-ink)] hover:bg-[var(--portal-green-soft)]">Assignments <ArrowRight size={13} aria-hidden="true" /></Link>
                    <button type="button" onClick={() => onEdit(branch)} className={action}>Edit</button>
                    {branch.status === 'ACTIVE'
                      ? <button type="button" disabled={saving} onClick={() => void confirmDeactivate(branch)} className={action}>{saving ? 'Saving…' : 'Deactivate'}</button>
                      : <button type="button" disabled={saving} onClick={() => toggle.mutate(branch)} className={action}>{saving ? 'Saving…' : 'Reactivate'}</button>}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
