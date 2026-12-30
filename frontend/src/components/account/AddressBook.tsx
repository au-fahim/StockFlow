'use client';

import { useState, type FormEvent } from 'react';
import { useRemote, useSubmit } from '@/hook/useRemote';
import { api, type CustomerAddress } from '@/libs/api';
import { field, panel, small } from './ui';
import { confirmAction } from '@/libs/confirm';
import { Empty, Loading } from '@/components/ui/States';
import { MapPin } from 'lucide-react';

const inputs: { name: 'label' | 'recipientName' | 'phone' | 'line1' | 'line2' | 'city' | 'region' | 'postalCode'; label: string; required?: boolean; min?: number; max?: number; wide?: boolean; pattern?: string }[] = [
  { name: 'label', label: 'Label, such as Home (optional)', max: 30 },
  { name: 'recipientName', label: 'Recipient name', required: true, min: 2, max: 80 },
  { name: 'phone', label: 'Phone, digits only', required: true, pattern: '\\+?[0-9]{6,15}' },
  { name: 'city', label: 'City', required: true, min: 2, max: 60 },
  { name: 'line1', label: 'Road, house, area', required: true, min: 5, max: 200, wide: true },
  { name: 'line2', label: 'More address details (optional)', max: 200, wide: true },
  { name: 'region', label: 'Region (optional)', max: 60 },
  { name: 'postalCode', label: 'Postal code (optional)', max: 12 },
];

export default function AddressBook() {
  const { data, error: loadError, loading, reload } = useRemote<CustomerAddress[]>('/me/addresses');
  const { submit, busy } = useSubmit();
  const [editing, setEditing] = useState<CustomerAddress | null>(null);

  const run = async (action: () => Promise<unknown>, success: string) => {
    const done = await submit(action, success);
    if (done) reload();
    return done;
  };
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const entries = [...new FormData(form)].map(([name, value]) => [name, String(value).trim()] as const);
    const done = await run(async () => {
      const cleared = inputs.find((input) => editing?.[input.name] && !entries.some(([name, value]) => name === input.name && value));
      // The API has no way to empty a saved field, so say so instead of silently keeping the old value.
      if (cleared) throw new Error(`“${cleared.label}” can be changed but not emptied. To clear it, remove this address and add it again.`);
      const body = Object.fromEntries(entries.filter(([, value]) => value));
      await (editing ? api(`/me/addresses/${editing.id}`, 'PATCH', body) : api('/me/addresses', 'POST', body));
    }, editing ? 'Address updated.' : 'Address added.');
    if (done) {
      setEditing(null);
      form.reset();
    }
  };

  return (
    <div className="space-y-6">
      {loadError && <p role="alert" className={panel}>{loadError}</p>}
      <section className={panel}>
        {loading && <Loading label="Loading…" className="py-2" />}
        {data?.length === 0 && <Empty icon={MapPin}>No address saved yet. Add one below.</Empty>}
        {data?.map((address) => (
          <div key={address.id} className="flex flex-wrap items-center gap-2 border-b border-line py-3 text-sm last:border-0">
            <p className="min-w-48 flex-1">
              <b>{address.label || address.recipientName}</b>
              {address.isDefault && <span className="ml-2 rounded-full bg-well px-2 py-0.5 text-xs">Default</span>}
              <span className="block text-muted">{[address.recipientName, address.phone, address.line1, address.line2, address.city, address.region, address.postalCode].filter(Boolean).join(', ')}</span>
            </p>
            <button type="button" className={small} onClick={() => setEditing(address)}>Edit</button>
            {!address.isDefault && <button type="button" className={small} disabled={busy} onClick={() => void run(() => api(`/me/addresses/${address.id}/set-default`, 'POST'), 'Default address changed.')}>Make default</button>}
            <button type="button" className={small} disabled={busy} onClick={() => { void confirmAction('Remove this address?', 'Remove', true).then((yes) => { if (yes) void run(() => api(`/me/addresses/${address.id}`, 'DELETE'), 'Address removed.').then((done) => { if (done && editing?.id === address.id) setEditing(null); }); }); }}>Remove</button>
          </div>
        ))}
      </section>
      <form key={editing?.id ?? 'new'} onSubmit={(event) => void save(event)} className={`${panel} grid gap-3 sm:grid-cols-2`}>
        <h2 className="text-xl font-bold sm:col-span-2">{editing ? 'Edit address' : 'Add an address'}</h2>
        {inputs.map((input) => (
          <label key={input.name} className={`block text-sm font-medium ${input.wide ? 'sm:col-span-2' : ''}`}>{input.label}
            <input name={input.name} defaultValue={editing?.[input.name] ?? ''} required={input.required} minLength={input.min} maxLength={input.max} pattern={input.pattern} className={`${field} mt-1 font-normal`} />
          </label>
        ))}
        <button type="submit" className="btn btn-primary sm:col-span-2" disabled={busy}>{editing ? 'Save address' : 'Add address'}</button>
        {editing && <button type="button" className={`${small} sm:col-span-2`} onClick={() => setEditing(null)}>Cancel editing</button>}
      </form>
    </div>
  );
}
