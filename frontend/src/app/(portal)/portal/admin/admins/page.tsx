'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { actionClass, Badge, Card, DataTable, dateTime, Field, inputClass, PageHeader, primaryClass, ReasonDialog, text } from '@/components/portal/ui';
import { useRemote, useSubmit } from '@/hook/useRemote';
import { api, type BusinessMember } from '@/libs/api';
import { confirmAction } from '@/libs/confirm';

export default function AdminsPage() {
  const { business, membership } = usePortalAccess();
  const base = business ? `/businesses/${business.id}` : null;
  const admins = useRemote<BusinessMember[]>(base && `${base}/members?role=ADMIN`);
  const { submit, busy } = useSubmit();
  const [suspending, setSuspending] = useState<BusinessMember | null>(null);

  const run = async (action: () => Promise<unknown>, success: string) => {
    const done = await submit(action, success);
    if (done) admins.reload();
    return done;
  };
  const confirmed = async (question: string, action: () => Promise<unknown>, success: string, label: string) => {
    if (await confirmAction(question, label, true)) void run(action, success);
  };
  const addAdmin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const email = text(new FormData(form), 'email');
    if ((await confirmAction(`Give ${email} full Admin access to this business?`, 'Make Admin')) && (await run(() => api(`${base}/admins`, 'POST', { email }), `${email} is now an Admin.`))) form.reset();
  };

  const actions = (member: BusinessMember) => {
    if (member.id === membership?.id) return <span className="text-xs text-[var(--portal-muted)]">This is you</span>;
    const path = `${base}/admins/${member.id}`;
    const name = member.user.name;
    return (
      <div className="flex flex-wrap gap-1.5">
        {member.status === 'ACTIVE' && (
          <>
            <button type="button" className={actionClass} disabled={busy} onClick={() => void confirmed(`Change ${name} from Admin to Manager? They will need a branch assignment.`, () => api(path, 'PATCH', { role: 'MANAGER' }), `${name} is now a Manager.`, 'Make Manager')}>Make Manager</button>
            <button type="button" className={actionClass} disabled={busy} onClick={() => setSuspending(member)}>Suspend</button>
            <button type="button" className={actionClass} disabled={busy} onClick={() => void confirmed(`Deactivate ${name}? They will lose Admin access.`, () => api(`${path}/deactivate`, 'POST'), `${name} was deactivated.`, 'Deactivate')}>Deactivate</button>
          </>
        )}
        {member.status === 'SUSPENDED' && <button type="button" className={actionClass} disabled={busy} onClick={() => void run(() => api(`${path}/reactivate`, 'POST'), `${name} was reactivated.`)}>Reactivate</button>}
        {member.status !== 'REMOVED' && <button type="button" className={`${actionClass} text-red-700!`} disabled={busy} onClick={() => void confirmed(`Remove ${name} from this business? To give access back you must add them again.`, () => api(path, 'DELETE'), `${name} was removed.`, 'Remove')}>Remove</button>}
      </div>
    );
  };

  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <PageHeader eyebrow="Admin management" title="Admins" description="Admins can manage every branch. A business must always keep at least one active Admin." />
      <Card title="Add an Admin" description="The person must already have a StockFlow account.">
        <form onSubmit={(event) => void addAdmin(event)} className="flex flex-wrap items-end gap-3 p-5">
          <Field label="Account email" className="min-w-64 flex-1"><input name="email" type="email" required className={inputClass} /></Field>
          <button type="submit" className={primaryClass} disabled={busy}>Add Admin</button>
        </form>
      </Card>
      <Card title="Admin accounts">
        <DataTable
          columns={['Admin', 'Status', 'Joined', 'Actions']}
          loading={admins.loading}
          error={admins.error}
          empty="No Admin accounts found."
          rows={(admins.data ?? []).map((member) => ({
            key: member.id,
            cells: [
              <span key="name"><Link href={`/portal/admin/team/${member.id}`} className="font-semibold text-[var(--portal-ink)] hover:underline">{member.user.name}</Link><span className="mt-1 block text-xs text-[var(--portal-muted)]">{member.user.email}</span></span>,
              <Badge key="status" value={member.status} />,
              dateTime(member.joinedAt),
              actions(member),
            ],
          }))}
        />
      </Card>
      {suspending && (
        <ReasonDialog
          title={`Suspend ${suspending.user.name}`}
          description="They lose access to the whole business until an Admin reactivates them."
          busy={busy}
          onClose={() => setSuspending(null)}
          onSubmit={(reason) => void run(() => api(`${base}/admins/${suspending.id}/suspend`, 'POST', { reason }), `${suspending.user.name} was suspended.`).then((done) => { if (done) setSuspending(null); })}
        />
      )}
    </div>
  );
}
