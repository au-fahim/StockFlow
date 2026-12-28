'use client';

import { FormEvent, useEffect, useState } from 'react';
import { api, type BusinessMember } from '@/lib/api';
import { usePortalAccess } from '@/components/portal/PortalAccess';

type Branding = { name: string; logoUrl: string | null; description: string; managerMemberIds: string[] };
type BusinessSettings = { id: string; name: string; slug: string; settings?: { storefront?: Partial<Branding> } };

export default function StorefrontSettingsPage() {
  const { business, membership } = usePortalAccess();
  const [form, setForm] = useState<Branding>({ name: '', logoUrl: null, description: '', managerMemberIds: [] });
  const [logoInput, setLogoInput] = useState('');
  const [managers, setManagers] = useState<BusinessMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [slug, setSlug] = useState('');

  useEffect(() => {
    if (!business || !membership) return;
    let active = true;
    void Promise.all([
      api<BusinessSettings>(`/businesses/${business.id}`),
      membership.role === 'ADMIN' ? api<BusinessMember[]>(`/businesses/${business.id}/members?role=MANAGER&status=ACTIVE`) : Promise.resolve([]),
    ]).then(([record, rows]) => {
      if (!active) return;
      const storefront = record.settings?.storefront ?? {};
      setSlug(record.slug);
      setForm({ name: storefront.name ?? record.name, logoUrl: storefront.logoUrl ?? null, description: storefront.description ?? '', managerMemberIds: storefront.managerMemberIds ?? [] });
      setLogoInput(storefront.logoUrl ?? '');
      setManagers(rows);
    }).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Could not load storefront settings.')).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [business, membership]);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!business) return;
    setSaving(true); setMessage(''); setError('');
    try {
      const payload = { name: form.name.trim(), logoUrl: logoInput.trim() || null, description: form.description.trim(), ...(membership?.role === 'ADMIN' ? { managerMemberIds: form.managerMemberIds } : {}) };
      await api(`/businesses/${business.id}/storefront-branding`, 'PUT', payload);
      setForm((current) => ({ ...current, ...payload }));
      setMessage('Storefront settings saved.');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not save storefront settings.'); }
    finally { setSaving(false); }
  };

  const toggleManager = (id: string) => setForm((current) => ({ ...current, managerMemberIds: current.managerMemberIds.includes(id) ? current.managerMemberIds.filter((item) => item !== id) : [...current.managerMemberIds, id] }));

  return <main className="mx-auto w-full max-w-4xl"><header className="mb-7"><p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--portal-green)]">Store settings</p><h1 className="text-3xl font-semibold tracking-tight text-[var(--portal-ink)] sm:text-4xl">Online storefront</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--portal-muted)]">Manage the public shop name, logo, and who can update these settings.</p></header>
    {(message || error) && <p role={error ? 'alert' : 'status'} className={`mb-4 rounded-xl border bg-white px-4 py-3 text-sm ${error ? 'border-red-200 text-red-700' : 'text-[var(--portal-ink)]'}`}>{error || message}</p>}
    {loading ? <p role="status" className="rounded-2xl border bg-white p-6 text-sm text-[var(--portal-muted)]">Loading storefront settings…</p> : <form onSubmit={(event) => void save(event)} className="space-y-5 rounded-2xl border bg-white p-5 shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)] sm:p-7"><label className="block text-sm font-semibold text-[var(--portal-ink)]">Website name<input required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-2 w-full rounded-xl border px-3 py-2.5 text-sm font-normal"/></label><label className="block text-sm font-semibold text-[var(--portal-ink)]">Logo image URL<input type="url" value={logoInput} onChange={(event) => setLogoInput(event.target.value)} placeholder="https://example.com/logo.png" className="mt-2 w-full rounded-xl border px-3 py-2.5 text-sm font-normal"/></label>{logoInput && <img src={logoInput} alt="Store logo preview" className="max-h-20 max-w-56 rounded-lg border bg-white p-2 object-contain"/>}<label className="block text-sm font-semibold text-[var(--portal-ink)]">Store description<textarea maxLength={500} rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="mt-2 w-full rounded-xl border px-3 py-2.5 text-sm font-normal"/></label>
      {membership?.role === 'ADMIN' && <fieldset className="rounded-xl border p-4"><legend className="px-1 text-sm font-semibold text-[var(--portal-ink)]">Managers allowed to edit storefront settings</legend><p className="mb-3 text-xs leading-5 text-[var(--portal-muted)]">Only selected active managers can update branding. Admin access is always enabled.</p>{managers.length ? <div className="space-y-2">{managers.map((manager) => <label key={manager.id} className="flex items-center gap-3 rounded-lg px-2 py-2 text-sm"><input type="checkbox" checked={form.managerMemberIds.includes(manager.id)} onChange={() => toggleManager(manager.id)} className="size-4 accent-[var(--portal-green)]"/><span><span className="block font-medium">{manager.user.name}</span><span className="text-xs text-[var(--portal-muted)]">{manager.user.email}</span></span></label>)}</div> : <p className="text-sm text-[var(--portal-muted)]">No active managers found.</p>}</fieldset>}
      {slug && <p className="text-xs text-[var(--portal-muted)]">Public storefront API: <code>/api/v1/storefront/{slug}</code></p>}<div className="flex justify-end"><button type="submit" disabled={saving} className="rounded-xl bg-[var(--portal-ink)] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save settings'}</button></div></form>}</main>;
}
