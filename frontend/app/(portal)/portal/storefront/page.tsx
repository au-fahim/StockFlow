'use client';

import { FormEvent, useEffect, useState } from 'react';
import { api, type BusinessMember, type Product } from '@/lib/api';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import CloudinaryImageField from '@/components/portal/CloudinaryImageField';

type HomeItem = { id: string; title: string; subtitle: string; imageUrl: string; href: string; ctaLabel: string };
type HomeSections = { highlighted: string[]; trending: string[]; newArrivals: string[]; mostWanted: string[]; hotSelling: string[] };
type Branding = { name: string; logoUrl: string | null; faviconUrl: string | null; description: string; managerMemberIds: string[]; heroSlides: HomeItem[]; promoCards: HomeItem[]; homeSections: HomeSections };
type BusinessSettings = { name: string; slug: string; settings?: { storefront?: Partial<Branding> } };
const emptySections: HomeSections = { highlighted: [], trending: [], newArrivals: [], mostWanted: [], hotSelling: [] };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const validIds = (value: unknown) => Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string' && uuidPattern.test(id)) : [];
const sectionNames: { key: keyof HomeSections; label: string }[] = [
  { key: 'highlighted', label: 'Highlighted products' }, { key: 'trending', label: 'Trending products' },
  { key: 'newArrivals', label: 'New arrivals' }, { key: 'mostWanted', label: 'Most wanted' }, { key: 'hotSelling', label: 'Hot selling' },
];

export default function StorefrontSettingsPage() {
  const { business, membership } = usePortalAccess();
  const [form, setForm] = useState<Branding>({ name: '', logoUrl: null, faviconUrl: null, description: '', managerMemberIds: [], heroSlides: [], promoCards: [], homeSections: emptySections });
  const [managers, setManagers] = useState<BusinessMember[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [slug, setSlug] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!business || !membership) return;
    let active = true;
    void Promise.all([
      api<BusinessSettings>(`/businesses/${business.id}`),
      membership.role === 'ADMIN' ? api<BusinessMember[]>(`/businesses/${business.id}/members?role=MANAGER&status=ACTIVE`) : Promise.resolve([]),
      api<Product[]>(`/products/${business.id}?page=1&limit=100`),
    ]).then(([record, managerRows, productRows]) => {
      if (!active) return;
      const saved = record.settings?.storefront ?? {};
      const savedSections = saved.homeSections ?? emptySections;
      const productIds = new Set(productRows.map((product) => product.id));
      setSlug(record.slug);
      setForm({
        name: saved.name ?? record.name, logoUrl: saved.logoUrl ?? null, faviconUrl: saved.faviconUrl ?? null,
        description: saved.description ?? '',
        managerMemberIds: validIds(saved.managerMemberIds).filter((id) => managerRows.some((manager) => manager.id === id)),
        heroSlides: saved.heroSlides ?? [], promoCards: saved.promoCards ?? [],
        homeSections: Object.fromEntries(sectionNames.map(({ key }) => [key, validIds(savedSections[key]).filter((id) => productIds.has(id))])) as HomeSections,
      });
      setManagers(managerRows);
      setProducts(productRows.filter((product) => product.status === 'PUBLISHED'));
    }).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Could not load storefront settings.')).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [business, membership]);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!business) return;
    const incomplete = [...form.heroSlides, ...form.promoCards].some((item) => !item.title.trim() || !item.imageUrl || !item.href.trim() || !item.ctaLabel.trim());
    if (incomplete) { setError('Finish each banner and promotion: add a title, upload or enter an image URL, and provide a link.'); return; }
    setSaving(true); setMessage(''); setError('');
    try {
      const payload = { ...form, name: form.name.trim(), description: form.description.trim(), ...(membership?.role === 'ADMIN' ? {} : { managerMemberIds: undefined }) };
      await api(`/businesses/${business.id}/storefront-branding`, 'PUT', payload);
      setMessage('Storefront settings saved.');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not save storefront settings.'); }
    finally { setSaving(false); }
  };

  const toggleManager = (id: string) => setForm((current) => ({ ...current, managerMemberIds: current.managerMemberIds.includes(id) ? current.managerMemberIds.filter((item) => item !== id) : [...current.managerMemberIds, id] }));
  const updateItem = (kind: 'heroSlides' | 'promoCards', id: string, key: keyof HomeItem, value: string) => setForm((current) => ({ ...current, [kind]: current[kind].map((item) => item.id === id ? { ...item, [key]: value } : item) }));
  const addItem = (kind: 'heroSlides' | 'promoCards') => setForm((current) => ({ ...current, [kind]: [...current[kind], { id: crypto.randomUUID(), title: '', subtitle: '', imageUrl: '', href: '/shop', ctaLabel: 'Shop now' }] }));
  const removeItem = (kind: 'heroSlides' | 'promoCards', id: string) => setForm((current) => ({ ...current, [kind]: current[kind].filter((item) => item.id !== id) }));
  const toggleProduct = (section: keyof HomeSections, id: string) => setForm((current) => ({ ...current, homeSections: { ...current.homeSections, [section]: current.homeSections[section].includes(id) ? current.homeSections[section].filter((value) => value !== id) : [...current.homeSections[section], id] } }));
  const imageItems = (kind: 'heroSlides' | 'promoCards', label: string) => <section className="rounded-xl border p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-sm font-semibold text-[var(--portal-ink)]">{label}</h2><p className="mt-1 text-xs text-[var(--portal-muted)]">Upload and preview each image before it is sent to Cloudinary.</p></div><button type="button" onClick={() => addItem(kind)} className="rounded-lg border px-3 py-2 text-xs font-semibold">Add {kind === 'heroSlides' ? 'slide' : 'promotion'}</button></div><div className="mt-4 space-y-4">{form[kind].map((item, index) => <article key={item.id} className="space-y-3 rounded-xl bg-[var(--portal-canvas)] p-4"><div className="flex justify-between"><p className="text-xs font-semibold uppercase tracking-wide">{label} {index + 1}</p><button type="button" onClick={() => removeItem(kind, item.id)} className="text-xs font-semibold text-red-700">Remove</button></div><CloudinaryImageField businessId={business!.id} label="Image" value={item.imageUrl} onChange={(url) => updateItem(kind, item.id, 'imageUrl', url)}/><input value={item.title} onChange={(event) => updateItem(kind, item.id, 'title', event.target.value)} placeholder="Title" className="w-full rounded-lg border px-3 py-2 text-sm"/><input value={item.subtitle} onChange={(event) => updateItem(kind, item.id, 'subtitle', event.target.value)} placeholder="Supporting text" className="w-full rounded-lg border px-3 py-2 text-sm"/><div className="grid gap-2 sm:grid-cols-2"><input value={item.href} onChange={(event) => updateItem(kind, item.id, 'href', event.target.value)} placeholder="Link, e.g. /shop" className="w-full rounded-lg border px-3 py-2 text-sm"/><input value={item.ctaLabel} onChange={(event) => updateItem(kind, item.id, 'ctaLabel', event.target.value)} placeholder="Button label" className="w-full rounded-lg border px-3 py-2 text-sm"/></div></article>)}</div></section>;

  return <main className="mx-auto w-full max-w-4xl"><header className="mb-7"><p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--portal-green)]">Store settings</p><h1 className="text-3xl font-semibold tracking-tight text-[var(--portal-ink)] sm:text-4xl">Online storefront</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--portal-muted)]">Manage branding, homepage promotions, product groups, and authorized managers.</p></header>
    {(message || error) && <p role={error ? 'alert' : 'status'} className={`mb-4 rounded-xl border bg-white px-4 py-3 text-sm ${error ? 'border-red-200 text-red-700' : 'text-[var(--portal-ink)]'}`}>{error || message}</p>}
    {loading ? <p role="status" className="rounded-2xl border bg-white p-6 text-sm text-[var(--portal-muted)]">Loading storefront settings…</p> : <form onSubmit={(event) => void save(event)} className="space-y-5 rounded-2xl border bg-white p-5 shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)] sm:p-7"><label className="block text-sm font-semibold text-[var(--portal-ink)]">Website name<input required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-2 w-full rounded-xl border px-3 py-2.5 text-sm font-normal"/></label><CloudinaryImageField businessId={business!.id} label="Store logo (paste a URL or upload)" value={form.logoUrl ?? ''} onChange={(url) => setForm({ ...form, logoUrl: url || null })}/><CloudinaryImageField businessId={business!.id} label="Favicon (paste a URL or upload)" value={form.faviconUrl ?? ''} onChange={(url) => setForm({ ...form, faviconUrl: url || null })} accept="image/png,image/x-icon,image/vnd.microsoft.icon"/><label className="block text-sm font-semibold text-[var(--portal-ink)]">Store description<textarea maxLength={500} rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="mt-2 w-full rounded-xl border px-3 py-2.5 text-sm font-normal"/></label>
      {imageItems('heroSlides', 'Hero slider')}{imageItems('promoCards', 'Brand promotions')}
      <section className="rounded-xl border p-4"><h2 className="text-sm font-semibold">Homepage product groups</h2><p className="mt-1 text-xs text-[var(--portal-muted)]">Choose published products for each section. Empty groups stay hidden on the storefront.</p><div className="mt-4 space-y-4">{sectionNames.map(({ key, label }) => <fieldset key={key} className="rounded-lg bg-[var(--portal-canvas)] p-3"><legend className="px-1 text-xs font-semibold">{label}</legend>{products.length ? <div className="grid gap-2 sm:grid-cols-2">{products.map((product) => <label key={`${key}-${product.id}`} className="flex items-center gap-2 text-xs"><input type="checkbox" checked={form.homeSections[key].includes(product.id)} onChange={() => toggleProduct(key, product.id)} className="size-4 accent-[var(--portal-green)]"/>{product.name}</label>)}</div> : <p className="text-xs text-[var(--portal-muted)]">No published products are available.</p>}</fieldset>)}</div></section>
      {membership?.role === 'ADMIN' && <fieldset className="rounded-xl border p-4"><legend className="px-1 text-sm font-semibold text-[var(--portal-ink)]">Managers allowed to edit these settings</legend><p className="mb-3 text-xs leading-5 text-[var(--portal-muted)]">Admin access is always enabled. Selected active managers can edit content and upload its images.</p>{managers.length ? <div className="space-y-2">{managers.map((manager) => <label key={manager.id} className="flex items-center gap-3 rounded-lg px-2 py-2 text-sm"><input type="checkbox" checked={form.managerMemberIds.includes(manager.id)} onChange={() => toggleManager(manager.id)} className="size-4 accent-[var(--portal-green)]"/><span><span className="block font-medium">{manager.user.name}</span><span className="text-xs text-[var(--portal-muted)]">{manager.user.email}</span></span></label>)}</div> : <p className="text-sm text-[var(--portal-muted)]">No active managers found.</p>}</fieldset>}
      {slug && <p className="text-xs text-[var(--portal-muted)]">Public storefront: <code>{slug}</code></p>}<div className="flex justify-end"><button type="submit" disabled={saving} className="rounded-xl bg-[var(--portal-ink)] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save storefront'}</button></div></form>}</main>;
}
