'use client';

import { usePortalAccess } from '@/components/portal/PortalAccess';

export default function AdminOnly({ children }: { children: React.ReactNode }) {
  const { membership, authLoading } = usePortalAccess();

  if (authLoading) return <p className="rounded-xl border bg-white p-5 text-sm text-[var(--portal-muted)]" role="status">Checking your access…</p>;
  if (membership?.role !== 'ADMIN') {
    return (
      <section className="rounded-2xl border bg-white p-6" role="alert">
        <h1 className="text-lg font-semibold text-[var(--portal-ink)]">Admin access required</h1>
        <p className="mt-2 text-sm leading-6 text-[var(--portal-muted)]">Only a business Admin can manage branches, Manager and Staff accounts, or branch assignments.</p>
      </section>
    );
  }

  return children;
}
