'use client';

import { useState, type FormEvent } from 'react';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { actionClass, Badge, Card, DataTable, dateTime, Field, inputClass, label, Message, Modal, money, Notice, PageHeader, primaryClass, text, toIso, toLocalInput } from '@/components/portal/ui';
import { useRemote, useSubmit } from '@/hook/useRemote';
import { api, type DeliveryAreaType, type DeliveryPolicy } from '@/libs/api';

const areas: { value: DeliveryAreaType; label: string }[] = [
  { value: 'ALL', label: 'Everywhere' },
  { value: 'REGION', label: 'Region' },
  { value: 'CITY', label: 'City' },
  { value: 'POSTAL_CODE', label: 'Postal code' },
];

export default function DeliveryPage() {
  const { business, branches, membership, selectedBranch } = usePortalAccess();
  const isAdmin = membership?.role === 'ADMIN';
  const base = business ? `/businesses/${business.id}` : null;
  // Admins without a selected branch work on the whole business; everyone else on one branch.
  const collection = !base || !membership || membership.role === 'STAFF' ? null : selectedBranch ? `${base}/branches/${selectedBranch.id}/delivery-policies` : isAdmin ? `${base}/delivery-policies` : null;
  const policies = useRemote<DeliveryPolicy[]>(collection);
  const { submit, busy, error, notice } = useSubmit();
  const [editing, setEditing] = useState<DeliveryPolicy | 'new' | null>(null);
  const [areaType, setAreaType] = useState<DeliveryAreaType>('ALL');
  const policy = editing && editing !== 'new' ? editing : null;

  const open = (value: DeliveryPolicy | 'new') => {
    setAreaType(value === 'new' ? 'ALL' : value.areaType);
    setEditing(value);
  };
  const run = async (action: () => Promise<unknown>, success: string) => {
    const done = await submit(action, success);
    if (done) policies.reload();
    return done;
  };
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const branchId = text(form, 'branchId');
    const payload = {
      name: text(form, 'name'),
      areaType,
      areaValue: areaType === 'ALL' ? null : text(form, 'areaValue'),
      fee: Number(form.get('fee')),
      isActive: form.get('isActive') === 'on',
      startsAt: toIso(form.get('startsAt')),
      endsAt: toIso(form.get('endsAt')),
    };
    const done = await run(() => (policy ? api(`${collection}/${policy.id}`, 'PATCH', payload) : api(collection!, 'POST', { ...payload, ...(branchId ? { branchId } : {}) })), 'Delivery policy saved.');
    if (done) setEditing(null);
  };

  if (membership?.role === 'STAFF') return <Message>Only Managers and Admins can manage delivery policies.</Message>;
  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <PageHeader eyebrow="Online orders" title="Delivery policies" description="Checkout uses the most specific active policy. A branch policy always wins over a business-wide one. Without a matching policy, customers cannot choose delivery.">
        <button type="button" className={primaryClass} onClick={() => open('new')}>Add policy</button>
      </PageHeader>
      {!editing && <Notice error={error} notice={notice} />}
      <Card title={selectedBranch ? `${selectedBranch.name} policies` : 'All policies'} description={selectedBranch ? 'Business-wide policies also apply here but are not listed.' : 'Business-wide and branch policies'}>
        <DataTable
          columns={['Policy', 'Applies to', 'Area', 'Fee', 'Schedule', 'Status', 'Actions']}
          loading={policies.loading}
          error={policies.error}
          empty="No delivery policies yet."
          rows={(policies.data ?? []).map((item) => ({
            key: item.id,
            cells: [
              <span key="name" className="font-semibold">{item.name}</span>,
              item.branch?.name ?? (item.branchId ? selectedBranch?.name : 'Whole business'),
              item.areaType === 'ALL' ? 'Everywhere' : `${label(item.areaType)}: ${item.areaValue}`,
              money(item.fee),
              item.startsAt || item.endsAt ? `${item.startsAt ? dateTime(item.startsAt) : 'Now'} – ${item.endsAt ? dateTime(item.endsAt) : 'no end'}` : 'Always',
              <Badge key="status" value={item.isActive ? 'ACTIVE' : 'INACTIVE'} />,
              <div key="actions" className="flex gap-1.5">
                <button type="button" className={actionClass} onClick={() => open(item)}>Edit</button>
                {item.isActive && <button type="button" className={actionClass} disabled={busy} onClick={() => { if (window.confirm(`Deactivate “${item.name}”?`)) void run(() => api(`${collection}/${item.id}`, 'DELETE'), 'Policy deactivated.'); }}>Deactivate</button>}
              </div>,
            ],
          }))}
        />
      </Card>
      {editing && (
        <Modal title={policy ? 'Edit delivery policy' : 'Add delivery policy'} onClose={() => setEditing(null)}>
          <Notice error={error} />
          <form onSubmit={(event) => void save(event)} className="grid gap-4 sm:grid-cols-2">
            <Field label="Name"><input name="name" required minLength={2} maxLength={100} defaultValue={policy?.name} className={inputClass} /></Field>
            <Field label="Fee"><input name="fee" type="number" required min={0} step="0.01" defaultValue={policy?.fee} className={inputClass} /></Field>
            <Field label="Area type"><select value={areaType} onChange={(event) => setAreaType(event.target.value as DeliveryAreaType)} className={inputClass}>{areas.map((area) => <option key={area.value} value={area.value}>{area.label}</option>)}</select></Field>
            {areaType !== 'ALL' && <Field label={`${label(areaType)} name`}><input name="areaValue" required maxLength={100} defaultValue={policy?.areaValue ?? ''} className={inputClass} /></Field>}
            {!policy && !selectedBranch && <Field label="Applies to"><select name="branchId" className={inputClass}><option value="">Whole business</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></Field>}
            <Field label="Starts (optional)"><input name="startsAt" type="datetime-local" defaultValue={toLocalInput(policy?.startsAt)} className={inputClass} /></Field>
            <Field label="Ends (optional)"><input name="endsAt" type="datetime-local" defaultValue={toLocalInput(policy?.endsAt)} className={inputClass} /></Field>
            <label className="flex items-center gap-2 text-sm sm:col-span-2"><input name="isActive" type="checkbox" defaultChecked={policy?.isActive ?? true} className="size-4 accent-[var(--portal-green)]" />Active</label>
            <button type="submit" className={primaryClass} disabled={busy}>{busy ? 'Saving…' : 'Save policy'}</button>
          </form>
        </Modal>
      )}
    </div>
  );
}
