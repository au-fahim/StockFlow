'use client';

import { Modal } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import { Loading } from '@/components/ui/States';
import { useProductBranches, useSetBranchAvailability } from '@/hook/product.hook';
import type { Product } from '@/types/product.type';

/** Chooses the branches that sell a product. */
export default function BranchAvailabilityDialog({ product, onClose }: { product: Product; onClose: () => void }) {
  const branches = useProductBranches(product.id);
  const change = useSetBranchAvailability(product);
  const published = product.status === 'PUBLISHED';

  return (
    <Modal title="Branch availability" description={`${product.name} · ${product.status}`} onClose={onClose}>
      <p className="mt-4 text-sm leading-6 text-[var(--portal-muted)]">Enable this product at an active branch to list its active variants in POS. Inventory quantity is managed separately.</p>
      {!published && <p className="mt-4 rounded-xl bg-amber-50 px-3.5 py-3 text-sm text-amber-900">Publish this product before enabling it at a branch.</p>}
      {branches.isPending && <Loading label="Loading branches…" className="mt-5 rounded-xl border p-4" />}
      {!branches.data && branches.error && <ErrorState error={branches.error} onRetry={() => void branches.refetch()} className="mt-5 rounded-xl border p-4 text-[var(--portal-danger)]" />}
      {branches.data?.length === 0 && <p className="mt-5 rounded-xl border p-4 text-sm text-[var(--portal-muted)]">No active branches found. Create or activate a branch first.</p>}
      {branches.data && branches.data.length > 0 && (
        <ul className="mt-5 divide-y rounded-xl border">
          {branches.data.map((branch) => (
            <li key={branch.branchId} className="flex items-center justify-between gap-4 px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-[var(--portal-ink)]">{branch.branchName}</p>
                <p className="mt-0.5 text-xs text-[var(--portal-muted)]">{branch.branchCode} · {branch.isAvailable ? 'Available for sale' : 'Not available for sale'}</p>
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold text-[var(--portal-ink)]">
                <input type="checkbox" checked={branch.isAvailable} disabled={change.isPending || !published} onChange={() => change.mutate(branch)} className="size-4 accent-[var(--portal-green)]" />
                <span className="sr-only">Enable at {branch.branchName}</span>
                <span aria-hidden="true">{change.isPending && change.variables.branchId === branch.branchId ? 'Saving…' : branch.isAvailable ? 'On' : 'Off'}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-5 flex justify-end"><button type="button" onClick={onClose} className="rounded-xl border px-4 py-2 text-sm font-semibold text-[var(--portal-muted)]">Done</button></div>
    </Modal>
  );
}
