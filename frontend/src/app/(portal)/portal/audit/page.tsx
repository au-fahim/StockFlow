'use client';

import { useState } from 'react';
import AuditFilterForm from '@/components/forms/AuditFilterForm';
import AuditEntries from '@/components/portal/AuditEntries';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { Card, Message, PageHeader } from '@/components/portal/ui';
import type { AuditSearch } from '@/types/audit.type';

export default function AuditPage() {
  const { membership, selectedBranch } = usePortalAccess();
  const [search, setSearch] = useState<AuditSearch>({});

  if (membership?.role !== 'ADMIN' && membership?.role !== 'MANAGER') return <Message>Only Managers and Admins can read the audit log.</Message>;
  return (
    <div className="mx-auto w-full max-w-[1440px]">
      <PageHeader eyebrow="Business intelligence" title="Audit log" description="Who did what, and when. Shows the last 30 days unless you choose dates." />
      <Card title="Search"><AuditFilterForm onSearch={setSearch} /></Card>
      <AuditEntries search={search} branch={selectedBranch} />
    </div>
  );
}
