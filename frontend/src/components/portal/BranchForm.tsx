'use client';

import { useState, type FormEvent } from 'react';
import { api, type Branch } from '@/libs/api';

const field = 'mt-1 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[var(--portal-text)] placeholder:text-[var(--portal-muted)] focus:border-[var(--portal-green)] focus:outline-none focus:ring-2 focus:ring-[var(--portal-green)]/15';

export default function BranchForm({
  businessId,
  branch,
  onSaved,
  onCancel,
}: {
  businessId: string;
  branch?: Branch;
  onSaved: () => void;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(branch?.name ?? '');
  const [code, setCode] = useState(branch?.code ?? '');
  const [address, setAddress] = useState(branch?.address ?? '');
  const [phone, setPhone] = useState(branch?.phone ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    const payload = {
      name: name.trim(),
      code: code.trim(),
      address: address.trim() || null,
      phone: phone.trim() || null,
    };
    try {
      if (branch) {
        await api(`/businesses/${businessId}/branches/${branch.id}`, 'PATCH', payload);
      } else {
        await api(`/businesses/${businessId}/branches`, 'POST', payload);
      }
      onSaved();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Could not save the branch.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <label className="text-sm font-medium text-[var(--portal-text)]">
        Branch name
        <input className={field} value={name} onChange={(event) => setName(event.target.value)} maxLength={160} required />
      </label>
      <label className="text-sm font-medium text-[var(--portal-text)]">
        Branch code
        <input className={field} value={code} onChange={(event) => setCode(event.target.value)} pattern="[A-Za-z0-9_-]+" maxLength={40} required />
      </label>
      <label className="text-sm font-medium text-[var(--portal-text)] sm:col-span-2">
        Address <span className="font-normal text-[var(--portal-muted)]">(optional)</span>
        <input className={field} value={address} onChange={(event) => setAddress(event.target.value)} maxLength={500} />
      </label>
      <label className="text-sm font-medium text-[var(--portal-text)]">
        Phone <span className="font-normal text-[var(--portal-muted)]">(optional)</span>
        <input className={field} value={phone} onChange={(event) => setPhone(event.target.value)} maxLength={40} />
      </label>
      <div className="flex items-end gap-2 sm:col-span-2">
        <button disabled={busy} className="rounded-xl bg-[var(--portal-ink)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--portal-green)] disabled:opacity-50">
          {busy ? 'Saving…' : branch ? 'Save changes' : 'Create branch'}
        </button>
        {onCancel && <button type="button" onClick={onCancel} className="rounded-xl border px-4 py-2.5 text-sm font-semibold text-[var(--portal-text)] hover:bg-[var(--portal-canvas)]">Cancel</button>}
        {error && <p className="text-sm text-[var(--portal-danger)]" role="alert">{error}</p>}
      </div>
    </form>
  );
}
