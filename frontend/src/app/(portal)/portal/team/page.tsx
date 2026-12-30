'use client';

import { useState } from 'react';
import BranchSuspensionDialog from '@/components/portal/BranchSuspensionDialog';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { actionClass, Badge, Card, DataTable, dateTime, label, Message, Modal, Notice, PageHeader } from '@/components/portal/ui';
import { useRemote, useSubmit } from '@/hook/useRemote';
import { api, type BranchAssignment, type Suspension } from '@/libs/api';

type Member = { id: string; name: string };

export default function BranchTeamPage() {
  const { business, membership, selectedBranch } = usePortalAccess();
  const base = business ? `/businesses/${business.id}` : null;
  const allowed = membership?.role === 'ADMIN' || membership?.role === 'MANAGER';
  const [suspending, setSuspending] = useState<Member | null>(null);
  const [viewing, setViewing] = useState<Member | null>(null);
  const team = useRemote<BranchAssignment[]>(allowed && base && selectedBranch ? `${base}/branches/${selectedBranch.id}/assignments` : null);
  const history = useRemote<Suspension[]>(base && viewing ? `${base}/members/${viewing.id}/suspensions` : null);
  const { submit, busy, error, notice } = useSubmit();

  if (!allowed) return <Message>Only Managers and Admins can see the branch team.</Message>;
  if (!selectedBranch) return <Message>Select a branch from the header to see its team.</Message>;
  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <PageHeader eyebrow="Branch operations" title="Branch team" description={`People assigned to ${selectedBranch.name}. Managers can suspend Staff at this branch for a limited time.`} />
      <Notice error={error} notice={notice} />
      <Card title="Active assignments">
        <DataTable
          columns={['Member', 'Role', 'Assigned from', 'Until', 'Actions']}
          loading={team.loading}
          error={team.error}
          empty="Nobody is assigned to this branch."
          rows={(team.data ?? []).filter((item) => item.status === 'ACTIVE').map((item) => {
            const member = { id: item.businessMemberId, name: item.businessMember?.user.name ?? 'Member' };
            return {
              key: item.id,
              cells: [
                <span key="name"><span className="font-semibold text-[var(--portal-ink)]">{member.name}</span><span className="mt-1 block text-xs text-[var(--portal-muted)]">{item.businessMember?.user.email}</span></span>,
                label(item.businessMember?.role ?? 'STAFF'),
                dateTime(item.activeFrom),
                item.activeTo ? dateTime(item.activeTo) : 'Ongoing',
                <div key="actions" className="flex flex-wrap gap-1.5">
                  <button type="button" className={actionClass} onClick={() => setViewing(member)}>Suspensions</button>
                  {item.businessMember?.role === 'STAFF' && item.businessMember.status === 'ACTIVE' && <button type="button" className={actionClass} onClick={() => setSuspending(member)}>Suspend</button>}
                </div>,
              ],
            };
          })}
        />
      </Card>
      {suspending && (
        <BranchSuspensionDialog
          name={suspending.name}
          branches={[selectedBranch]}
          requireEnd={membership?.role === 'MANAGER'}
          busy={busy}
          onClose={() => setSuspending(null)}
          onSubmit={(value) => void submit(() => api(`${base}/members/${suspending.id}/suspend`, 'POST', value), `${suspending.name} was suspended at ${selectedBranch.name}.`).then((done) => { if (done) setSuspending(null); })}
        />
      )}
      {viewing && (
        <Modal title={`${viewing.name}: suspensions`} onClose={() => setViewing(null)}>
          {history.loading && <Message>Loading…</Message>}
          {history.error && <p role="alert" className="text-sm text-red-700">{history.error}</p>}
          {history.data?.length === 0 && <Message>No suspensions at your branches.</Message>}
          <ul className="divide-y">
            {history.data?.map((item) => {
              const current = item.status === 'ACTIVE' && (!item.endsAt || new Date(item.endsAt) > new Date());
              return (
                <li key={item.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                  <div><p className="font-semibold">{item.branch?.name ?? 'Whole business'}</p><p>{item.reason}</p><p className="mt-1 text-xs text-[var(--portal-muted)]">{dateTime(item.startsAt)} – {item.endsAt ? dateTime(item.endsAt) : 'until reactivated'}</p></div>
                  {current && item.branchId ? <button type="button" className={actionClass} disabled={busy} onClick={() => void submit(() => api(`${base}/members/${viewing.id}/reactivate`, 'POST', { branchId: item.branchId }), `${viewing.name} was reactivated.`).then((done) => { if (done) setViewing(null); })}>Lift</button> : <Badge value={current ? 'ACTIVE' : item.status === 'REVOKED' ? 'REVOKED' : 'ENDED'} />}
                </li>
              );
            })}
          </ul>
        </Modal>
      )}
    </div>
  );
}
