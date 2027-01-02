'use client';

import { dateTime, Details, Modal } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import { Loading } from '@/components/ui/States';
import { useAuditLog } from '@/hook/audit.hook';

export default function AuditEntryDialog({ auditLogId, onClose }: { auditLogId: string; onClose: () => void }) {
  const { data: log, isPending, error, refetch } = useAuditLog(auditLogId);

  return (
    <Modal title="Audit entry" onClose={onClose}>
      {isPending && <Loading />}
      {error && !log && <ErrorState error={error} onRetry={() => void refetch()} className="text-red-700" />}
      {log && (
        <>
          <Details items={[['Action', log.action], ['Time', dateTime(log.createdAt)], ['Person', log.actorUser?.name ?? 'System'], ['Branch', log.branch?.name ?? 'Whole business'], ['Record type', log.entityType], ['Record ID', log.entityId]]} />
          {log.metadata && <pre className="overflow-x-auto rounded-xl bg-[var(--portal-canvas)] p-4 text-xs">{JSON.stringify(log.metadata, null, 2)}</pre>}
        </>
      )}
    </Modal>
  );
}
