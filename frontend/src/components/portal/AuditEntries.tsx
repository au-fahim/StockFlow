'use client';

import { useState } from 'react';
import AuditEntryDialog from '@/components/portal/AuditEntryDialog';
import { actionClass, Card, DataTable, dateTime, label, Pager, tableState } from '@/components/portal/ui';
import { useAuditLogs } from '@/hook/audit.hook';
import { useExistingPage, usePaging } from '@/hook/paging.hook';
import type { AuditSearch } from '@/types/audit.type';
import type { Branch } from '@/types/business.type';

export default function AuditEntries({ search, branch }: { search: AuditSearch; branch: Branch | null }) {
  const paging = usePaging(JSON.stringify([search, branch?.id]));
  const logs = useAuditLogs({ ...search, branchId: branch?.id, page: paging.page });
  useExistingPage(logs, paging);
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <Card title="Activity" description={branch?.name ?? 'All branches you can access'}>
      <DataTable
        {...tableState(logs)}
        columns={['Time', 'Person', 'Action', 'Record', 'Branch', '']}
        empty="Nothing matches this search."
        rows={(logs.data?.data ?? []).map((log) => ({
          key: log.id,
          cells: [
            dateTime(log.createdAt),
            <span key="who">{log.actorUser?.name ?? 'System'}{log.actorMember && <span className="block text-xs text-[var(--portal-muted)]">{label(log.actorMember.role)}</span>}</span>,
            label(log.action),
            log.entityType,
            log.branch?.name ?? 'Whole business',
            <button key="open" type="button" className={actionClass} onClick={() => setOpenId(log.id)}>Details</button>,
          ],
        }))}
      />
      <Pager meta={logs.data?.meta ?? null} onPage={paging.goTo} />
      {openId && <AuditEntryDialog auditLogId={openId} onClose={() => setOpenId(null)} />}
    </Card>
  );
}
