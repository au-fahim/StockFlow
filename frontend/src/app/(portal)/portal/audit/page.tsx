'use client';

import { useState, type FormEvent } from 'react';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { actionClass, Card, DataTable, dateTime, Details, Field, inputClass, label, Message, Modal, PageHeader, Pager, primaryClass, text } from '@/components/portal/ui';
import { useRemote } from '@/hook/useRemote';
import type { AuditLog } from '@/libs/api';
import { Loading } from '@/components/ui/States';

export default function AuditPage() {
  const { business, membership, selectedBranch } = usePortalAccess();
  const allowed = membership?.role === 'ADMIN' || membership?.role === 'MANAGER';
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const base = allowed && business ? `/businesses/${business.id}/audit-logs` : null;
  const query = new URLSearchParams({ page: String(page), limit: '25', ...filters, ...(selectedBranch ? { branchId: selectedBranch.id } : {}) });
  const logs = useRemote<AuditLog[]>(base && `${base}?${query}`);
  const detail = useRemote<AuditLog>(base && openId ? `${base}/${openId}` : null);

  // A page number only makes sense for the branch it was opened on.
  const [branchId, setBranchId] = useState(selectedBranch?.id);
  if (branchId !== selectedBranch?.id) {
    setBranchId(selectedBranch?.id);
    setPage(1);
  }
  const search = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setFilters(Object.fromEntries(['from', 'to', 'action', 'entityType'].map((name) => [name, text(form, name)]).filter(([, value]) => value)));
    setPage(1);
  };

  if (!allowed) return <Message>Only Managers and Admins can read the audit log.</Message>;
  return (
    <div className="mx-auto w-full max-w-[1440px]">
      <PageHeader eyebrow="Business intelligence" title="Audit log" description="Who did what, and when. Shows the last 30 days unless you choose dates." />
      <Card title="Search">
        <form onSubmit={search} className="grid items-end gap-3 p-5 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="From"><input name="from" type="date" className={inputClass} /></Field>
          <Field label="To"><input name="to" type="date" className={inputClass} /></Field>
          <Field label="Action contains"><input name="action" maxLength={100} placeholder="ORDER" className={inputClass} /></Field>
          <Field label="Record type"><input name="entityType" maxLength={100} placeholder="Product" className={inputClass} /></Field>
          <button type="submit" className={primaryClass}>Search</button>
        </form>
      </Card>
      <Card title="Activity" description={selectedBranch?.name ?? 'All branches you can access'}>
        <DataTable
          columns={['Time', 'Person', 'Action', 'Record', 'Branch', '']}
          loading={logs.loading}
          error={logs.error}
          empty="Nothing matches this search."
          rows={(logs.data ?? []).map((log) => ({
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
        <Pager meta={logs.meta} onPage={setPage} />
      </Card>
      {openId && (
        <Modal title="Audit entry" onClose={() => setOpenId(null)}>
          {detail.loading && <Loading label="Loading…" />}
          {detail.error && <p role="alert" className="text-sm text-red-700">{detail.error}</p>}
          {detail.data && (
            <>
              <Details items={[['Action', detail.data.action], ['Time', dateTime(detail.data.createdAt)], ['Person', detail.data.actorUser?.name ?? 'System'], ['Branch', detail.data.branch?.name ?? 'Whole business'], ['Record type', detail.data.entityType], ['Record ID', detail.data.entityId]]} />
              {detail.data.metadata && <pre className="overflow-x-auto rounded-xl bg-[var(--portal-canvas)] p-4 text-xs">{JSON.stringify(detail.data.metadata, null, 2)}</pre>}
            </>
          )}
        </Modal>
      )}
    </div>
  );
}
