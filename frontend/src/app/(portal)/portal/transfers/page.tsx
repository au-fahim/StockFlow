'use client';

import TransferForm from '@/components/forms/TransferForm';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import TransferList from '@/components/portal/TransferList';

export default function TransfersPage() {
  const { branches } = usePortalAccess();

  return (
    <div className="mx-auto w-full max-w-[1440px]">
      <div className="mb-7">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--portal-green)]">Branch operations</p>
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--portal-ink)] sm:text-4xl">Stock transfers</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--portal-muted)]">Request, approve, dispatch, and receive inventory between active branches.</p>
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_370px]">
        <TransferList />
        <section className="h-fit rounded-2xl border bg-card p-5 shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]">
          <div className="mb-5">
            <h2 className="font-semibold text-[var(--portal-ink)]">Request transfer</h2>
            <p className="mt-1 text-xs leading-5 text-[var(--portal-muted)]">Choose a source branch with stock and a different destination.</p>
          </div>
          {branches.length > 1 ? <TransferForm branches={branches} /> : <p className="rounded-xl bg-[var(--portal-canvas)] p-3 text-sm leading-6 text-[var(--portal-muted)]">A transfer requires access to at least two active branches. Ask an Admin to assign another branch or make the request from the destination branch.</p>}
        </section>
      </div>
    </div>
  );
}
