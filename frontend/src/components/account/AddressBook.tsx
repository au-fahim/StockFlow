'use client';

import { api } from '@/libs/api';
import { useAction, useData } from '@/hook/useApi';
import { field, panel, small } from './ui';

interface Address {
  id: string;
  label: string | null;
  recipientName: string;
  phone: string;
  line1: string;
  city: string;
  isDefault: boolean;
}

export default function AddressBook() {
  const { data, error, load } = useData<Address[]>('/me/addresses');
  const { run, busy, message } = useAction(load);

  const add = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const body = Object.fromEntries([...new FormData(form)].filter(([, v]) => v !== ''));
    run(async () => {
      await api('/me/addresses', 'POST', body);
      form.reset();
    }, 'Address added');
  };

  return (
    <div className="space-y-6">
      {(error || message) && <p role="status" className={panel}>{error || message}</p>}
      <section className={panel}>
        {data?.length === 0 && <p className="text-muted text-sm">No address saved yet. Add one below.</p>}
        {data?.map((a) => (
          <div key={a.id} className="flex flex-wrap items-center gap-2 py-3 border-b border-line last:border-0 text-sm">
            <p className="flex-1 min-w-48">
              <b>{a.label || a.recipientName}</b>
              {a.isDefault && <span className="ml-2 px-2 py-0.5 rounded-full bg-well text-xs">Default</span>}
              <span className="block text-muted">{a.recipientName}, {a.phone}, {a.line1}, {a.city}</span>
            </p>
            {!a.isDefault && (
              <button type="button" className={small} disabled={busy} onClick={() => run(() => api(`/me/addresses/${a.id}/set-default`, 'POST'))}>
                Make default
              </button>
            )}
            <button type="button" className={small} disabled={busy} onClick={() => run(() => api(`/me/addresses/${a.id}`, 'DELETE'), 'Address removed')}>
              Remove
            </button>
          </div>
        ))}
      </section>
      <form onSubmit={add} className={`${panel} grid gap-3 sm:grid-cols-2`}>
        <h2 className="text-xl font-bold sm:col-span-2">Add an address</h2>
        <input name="label" className={field} placeholder="Label (Home, Office)" aria-label="Label" />
        <input name="recipientName" className={field} placeholder="Recipient name" aria-label="Recipient name" required minLength={2} />
        <input name="phone" className={field} placeholder="Phone" aria-label="Phone" required />
        <input name="city" className={field} placeholder="City" aria-label="City" required minLength={2} />
        <input name="line1" className={`${field} sm:col-span-2`} placeholder="Road, house, area" aria-label="Address line" required minLength={5} />
        <button type="submit" className="btn btn-primary sm:col-span-2" disabled={busy}>Add address</button>
      </form>
    </div>
  );
}
