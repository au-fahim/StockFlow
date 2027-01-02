'use client';

import { useParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import BranchSuspensionDialog from '@/components/portal/BranchSuspensionDialog';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { actionClass, Badge, Card, DataTable, dateTime, Details, Field, inputClass, label, Modal, Notice, PageHeader, primaryClass, toIso, toLocalInput } from '@/components/portal/ui';
import { useRemote, useSubmit } from '@/hook/useRemote';
import { api, type BranchAssignment, type BusinessMember, type Suspension } from '@/libs/api';
import { confirmAction } from '@/libs/confirm';
import { Loading } from '@/components/ui/States';

const isCurrent = (item: Suspension) => item.status === 'ACTIVE' && (!item.endsAt || new Date(item.endsAt) > new Date());

export default function MemberPage() {
  const { memberId } = useParams<{ memberId: string }>();
  const { business, membership } = usePortalAccess();
  const base = business ? `/businesses/${business.id}` : null;
  // The backend reads any member through the admins route, not only Admins.
  const member = useRemote<BusinessMember>(base && `${base}/admins/${memberId}`);
  const assignments = useRemote<BranchAssignment[]>(base && `${base}/members/${memberId}/assignments`);
  const suspensions = useRemote<Suspension[]>(base && `${base}/members/${memberId}/suspensions`);
  const { submit, busy } = useSubmit();
  const [suspending, setSuspending] = useState(false);
  const [editing, setEditing] = useState<BranchAssignment | null>(null);

  const run = async (action: () => Promise<unknown>, success: string) => {
    const done = await submit(action, success);
    if (done) {
      member.reload();
      assignments.reload();
      suspensions.reload();
    }
    return done;
  };
  const saveDates = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editing) return;
    const form = new FormData(event.currentTarget);
    const payload = { activeFrom: toIso(form.get('activeFrom')), activeTo: toIso(form.get('activeTo')) };
    if (await run(() => api(`${base}/branch-assignments/${editing.id}`, 'PATCH', payload), 'Assignment dates updated.')) setEditing(null);
  };

  const data = member.data;
  const active = (assignments.data ?? []).filter((item) => item.status === 'ACTIVE');
  const canSuspend = data?.status === 'ACTIVE' && data.role !== 'ADMIN' && data.id !== membership?.id && active.length > 0;
  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <PageHeader eyebrow="Team member" title={data?.user.name ?? 'Member'} back={{ href: data?.role === 'ADMIN' ? '/portal/admin/admins' : '/portal/admin/team', label: data?.role === 'ADMIN' ? 'Back to Admins' : 'Back to team' }}>
        {canSuspend && <button type="button" className={actionClass} onClick={() => setSuspending(true)}>Suspend at a branch</button>}
      </PageHeader>
      <Notice error={member.error} />
      {member.loading && <Loading label="Loading member…" />}
      {data && (
        <>
          <Card title="Membership">
            <Details items={[['Email', data.user.email], ['Phone', data.user.phone], ['Role', label(data.role)], ['Status', <Badge key="status" value={data.status} />], ['Joined', dateTime(data.joinedAt)]]} />
          </Card>
          <Card title="Branch assignments" description="Ended assignments stay in the history.">
            <DataTable
              columns={['Branch', 'From', 'Until', 'Status', 'Actions']}
              loading={assignments.loading}
              error={assignments.error}
              empty="No branch assignments yet."
              rows={(assignments.data ?? []).map((item) => ({
                key: item.id,
                cells: [
                  item.branch?.name ?? '—',
                  dateTime(item.activeFrom),
                  item.activeTo ? dateTime(item.activeTo) : 'Ongoing',
                  <Badge key="status" value={item.status} />,
                  item.status === 'ACTIVE' ? (
                    <div key="actions" className="flex gap-1.5">
                      <button type="button" className={actionClass} onClick={() => setEditing(item)}>Edit dates</button>
                      <button type="button" className={actionClass} disabled={busy} onClick={() => { void confirmAction(`End the assignment at ${item.branch?.name ?? 'this branch'}?`, 'End assignment', true).then((yes) => { if (yes) void run(() => api(`${base}/branch-assignments/${item.id}/end`, 'POST'), 'Assignment ended.'); }); }}>End</button>
                    </div>
                  ) : '—',
                ],
              }))}
            />
          </Card>
          <Card title="Suspension history">
            <DataTable
              columns={['Scope', 'Reason', 'Started', 'Ends', 'Status', 'Actions']}
              loading={suspensions.loading}
              error={suspensions.error}
              empty="This member has never been suspended."
              rows={(suspensions.data ?? []).map((item) => ({
                key: item.id,
                cells: [
                  item.branch?.name ?? 'Whole business',
                  <span key="reason">{item.reason}{item.suspendedBy && <span className="mt-1 block text-xs text-[var(--portal-muted)]">By {item.suspendedBy.user.name}</span>}</span>,
                  dateTime(item.startsAt),
                  item.endsAt ? dateTime(item.endsAt) : 'Until reactivated',
                  <Badge key="status" value={item.status === 'ACTIVE' && !isCurrent(item) ? 'ENDED' : item.status} />,
                  isCurrent(item) ? <button key="action" type="button" className={actionClass} disabled={busy} onClick={() => void run(() => (data.role === 'ADMIN' ? api(`${base}/admins/${memberId}/reactivate`, 'POST') : api(`${base}/members/${memberId}/reactivate`, 'POST', item.branchId ? { branchId: item.branchId } : {})), 'Member reactivated.')}>Lift suspension</button> : '—',
                ],
              }))}
            />
          </Card>
        </>
      )}
      {suspending && data && (
        <BranchSuspensionDialog
          name={data.user.name}
          branches={[...new Map(active.map((item) => [item.branchId, { id: item.branchId, name: item.branch?.name ?? 'Branch' }])).values()]}
          requireEnd={false}
          busy={busy}
          onClose={() => setSuspending(false)}
          onSubmit={(value) => void run(() => api(`${base}/members/${memberId}/suspend`, 'POST', value), 'Member suspended at the branch.').then((done) => { if (done) setSuspending(false); })}
        />
      )}
      {editing && (
        <Modal title="Edit assignment dates" description={editing.branch?.name} onClose={() => setEditing(null)}>
          <form onSubmit={(event) => void saveDates(event)} className="space-y-4">
            <Field label="Active from"><input name="activeFrom" type="datetime-local" required defaultValue={toLocalInput(editing.activeFrom)} className={inputClass} /></Field>
            <Field label="Active until (empty = ongoing)"><input name="activeTo" type="datetime-local" defaultValue={toLocalInput(editing.activeTo)} className={inputClass} /></Field>
            <button type="submit" className={primaryClass} disabled={busy}>{busy ? 'Saving…' : 'Save dates'}</button>
          </form>
        </Modal>
      )}
    </div>
  );
}
