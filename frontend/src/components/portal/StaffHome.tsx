'use client';

import Link from 'next/link';
import { Activity } from 'lucide-react';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { PageHeader } from '@/components/portal/ui';

const tasks = [
  { href: '/portal/pos', name: 'New sale' },
  { href: '/portal/orders', name: 'Orders' },
  { href: '/portal/inventory', name: 'Check stock' },
  { href: '/portal/transfers', name: 'Transfers' },
  { href: '/portal/returns', name: 'Returns' },
];

/** The dashboard of Staff, who have no reports. */
export default function StaffHome() {
  const { selectedBranch } = usePortalAccess();

  return (
    <div className="mx-auto w-full max-w-[1440px]">
      <PageHeader eyebrow="Staff workspace" title="Operations workspace" description="Your assigned branch workspace is ready for day-to-day tasks." />
      <section className="rounded-2xl border bg-card p-6 shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]">
        <div className="flex items-start gap-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[var(--portal-green-soft)] text-[var(--portal-ink)]"><Activity size={20} aria-hidden="true" /></span>
          <div>
            <h2 className="font-semibold text-[var(--portal-ink)]">{selectedBranch?.name ?? 'Assigned branch'}</h2>
            <p className="mt-1 text-sm leading-6 text-[var(--portal-muted)]">Choose a task to start.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {tasks.map(({ href, name }) => <Link key={href} href={href} className="rounded-xl border px-4 py-2.5 text-sm font-semibold text-[var(--portal-ink)] hover:bg-[var(--portal-green-soft)]">{name}</Link>)}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
