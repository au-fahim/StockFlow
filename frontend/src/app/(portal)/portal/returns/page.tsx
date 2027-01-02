'use client';

import { useState } from 'react';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import RefundQueue from '@/components/portal/RefundQueue';
import ReturnQueue from '@/components/portal/ReturnQueue';
import { PageHeader } from '@/components/portal/ui';

const tabs = [{ value: 'returns', name: 'Return requests' }, { value: 'refunds', name: 'Refund queue' }] as const;

export default function ReturnsPage() {
  const { business, membership } = usePortalAccess();
  const [chosen, setChosen] = useState<(typeof tabs)[number]['value']>('returns');
  const isAdmin = membership?.role === 'ADMIN';
  // Another business can be opened where the person is not an Admin.
  const tab = isAdmin ? chosen : 'returns';

  return (
    <div className="mx-auto w-full max-w-[1440px]">
      <PageHeader eyebrow="Customer care" title="Returns and refunds" description="Inspect returned items, record decisions, and follow refund processing." />
      <div className="mb-5 flex gap-2 border-b">
        {tabs.filter(({ value }) => isAdmin || value === 'returns').map(({ value, name }) => (
          <button key={value} type="button" onClick={() => setChosen(value)} aria-pressed={tab === value} className={`border-b-2 px-4 py-3 text-sm font-semibold ${tab === value ? 'border-[var(--portal-green)] text-[var(--portal-ink)]' : 'border-transparent text-[var(--portal-muted)]'}`}>{name}</button>
        ))}
      </div>
      {tab === 'returns' ? <ReturnQueue key={business?.id} /> : <RefundQueue key={business?.id} />}
    </div>
  );
}
