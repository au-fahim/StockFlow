'use client';

import { FormEvent, useEffect, useState } from 'react';
import { api, type BusinessMember, type Product } from '@/libs/api';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import CloudinaryImageField from '@/components/portal/CloudinaryImageField';
import { notify } from '@/libs/notify';
import { useBranding } from '@/providers/BrandingProvider';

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
  const { business, membership, refreshBusiness } = usePortalAccess();
  const { refresh: refreshBranding } = useBranding();
  const [form, setForm] = useState<Branding>({ name: '', logoUrl: null, faviconUrl: null, description: '', managerMemberIds: [], heroSlides: [], promoCards: [], homeSections: emptySections });
  const [managers, setManagers] = useState<BusinessMember[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [slug, setSlug] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'identity' | 'hero' | 'promos' | 'groups' | 'access'>('identity');
  const [productQuery, setProductQuery] = useState('');
  const [pickerSection, setPickerSection] = useState<keyof HomeSections>('highlighted');

  // Saving refreshes `business`; only a different business may reload the form.
  const businessKey = business?.id;
  useEffect(() => {
    if (!businessKey || !membership) return;
    let active = true;
    void Promise.all([
      api<BusinessSettings>(`/businesses/${businessKey}`),
      membership.role === 'ADMIN' ? api<BusinessMember[]>(`/businesses/${businessKey}/members?role=MANAGER&status=ACTIVE`) : Promise.resolve([]),
      api<Product[]>(`/products/${businessKey}?page=1&limit=100`),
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
  }, [businessKey, membership]);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const businessId = membership?.businessId;
    if (!businessId || !uuidPattern.test(businessId)) {
      notify.error('Your signed-in business context does not contain a valid business ID. Sign out and sign in again, then retry.');
      return;
    }
    const incomplete = [...form.heroSlides, ...form.promoCards].some((item) => !item.title.trim() || !item.imageUrl || !item.href.trim() || !item.ctaLabel.trim());
    if (incomplete) { notify.warning('Finish each banner and promotion: add a title, upload or enter an image URL, and provide a link.'); return; }
    setSaving(true);
    try {
      const payload = { ...form, name: form.name.trim(), description: form.description.trim(), ...(membership?.role === 'ADMIN' ? {} : { managerMemberIds: undefined }) };
      await api(`/businesses/${businessId}/storefront-branding`, 'PUT', payload);
      notify.success('Storefront settings saved.');
      await Promise.all([refreshBusiness(), refreshBranding()]);
    } catch (reason) { notify.error(reason instanceof Error ? reason.message : 'Could not save storefront settings.'); }
    finally { setSaving(false); }
  };

  const toggleManager = (id: string) => setForm((current) => ({ ...current, managerMemberIds: current.managerMemberIds.includes(id) ? current.managerMemberIds.filter((item) => item !== id) : [...current.managerMemberIds, id] }));
  const updateItem = (kind: 'heroSlides' | 'promoCards', id: string, key: keyof HomeItem, value: string) => setForm((current) => ({ ...current, [kind]: current[kind].map((item) => item.id === id ? { ...item, [key]: value } : item) }));
  const addItem = (kind: 'heroSlides' | 'promoCards') => setForm((current) => ({ ...current, [kind]: [...current[kind], { id: crypto.randomUUID(), title: '', subtitle: '', imageUrl: '', href: '/shop', ctaLabel: 'Shop now' }] }));
  const removeItem = (kind: 'heroSlides' | 'promoCards', id: string) => setForm((current) => ({ ...current, [kind]: current[kind].filter((item) => item.id !== id) }));
  const toggleProduct = (section: keyof HomeSections, id: string) => setForm((current) => ({ ...current, homeSections: { ...current.homeSections, [section]: current.homeSections[section].includes(id) ? current.homeSections[section].filter((value) => value !== id) : [...current.homeSections[section], id] } }));
  const businessId = membership?.businessId ?? '';
  const imageItems = (kind: 'heroSlides' | 'promoCards', label: string) => <section className="rounded-xl border p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-sm font-semibold text-[var(--portal-ink)]">{label}</h2><p className="mt-1 text-xs text-[var(--portal-muted)]">Upload and preview each image before it is sent to Cloudinary.</p></div><button type="button" onClick={() => addItem(kind)} className="rounded-lg border px-3 py-2 text-xs font-semibold">Add {kind === 'heroSlides' ? 'slide' : 'promotion'}</button></div><div className="mt-4 space-y-4">{form[kind].map((item, index) => <article key={item.id} className="space-y-3 rounded-xl bg-[var(--portal-canvas)] p-4"><div className="flex justify-between"><p className="text-xs font-semibold uppercase tracking-wide">{label} {index + 1}</p><button type="button" onClick={() => removeItem(kind, item.id)} className="text-xs font-semibold text-red-700">Remove</button></div><CloudinaryImageField businessId={businessId} label="Image" value={item.imageUrl} onChange={(url) => updateItem(kind, item.id, 'imageUrl', url)}/><input value={item.title} onChange={(event) => updateItem(kind, item.id, 'title', event.target.value)} placeholder="Title" className="w-full rounded-lg border px-3 py-2 text-sm"/><input value={item.subtitle} onChange={(event) => updateItem(kind, item.id, 'subtitle', event.target.value)} placeholder="Supporting text" className="w-full rounded-lg border px-3 py-2 text-sm"/><div className="grid gap-2 sm:grid-cols-2"><input value={item.href} onChange={(event) => updateItem(kind, item.id, 'href', event.target.value)} placeholder="Link, e.g. /shop" className="w-full rounded-lg border px-3 py-2 text-sm"/><input value={item.ctaLabel} onChange={(event) => updateItem(kind, item.id, 'ctaLabel', event.target.value)} placeholder="Button label" className="w-full rounded-lg border px-3 py-2 text-sm"/></div></article>)}</div></section>;

  const tabs = [{ id: 'identity', label: 'Website identity' }, { id: 'hero', label: 'Home banner' }, { id: 'promos', label: 'Brand promotions' }, { id: 'groups', label: 'Product groups' }, { id: 'access', label: 'Access management' }] as const;
  return <main className="mx-auto w-full max-w-5xl"><header className="mb-7"><p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--portal-green)]">Store settings</p><h1 className="text-3xl font-semibold tracking-tight text-[var(--portal-ink)] sm:text-4xl">Online storefront</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--portal-muted)]">Edit one part of your storefront at a time. Your changes save together.</p></header>
    {error && <p role="alert" className="mb-4 rounded-xl border bg-card px-4 py-3 text-sm border-red-200 text-red-700">{error}</p>}
    {loading ? <p role="status" className="rounded-2xl border bg-card p-6 text-sm text-[var(--portal-muted)]">Loading storefront settings…</p> : <form onSubmit={(event) => void save(event)} className="overflow-hidden rounded-2xl border bg-card shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]"><div role="tablist" aria-label="Storefront settings" className="no-scrollbar flex gap-1 overflow-x-auto border-b bg-[var(--portal-canvas)] p-2">{tabs.map((tab) => <button key={tab.id} type="button" role="tab" aria-selected={activeTab === tab.id} onClick={() => setActiveTab(tab.id)} className={`shrink-0 rounded-xl px-4 py-2.5 text-sm font-semibold ${activeTab === tab.id ? 'bg-card text-[var(--portal-ink)] shadow-sm' : 'text-[var(--portal-muted)] hover:bg-white/70'}`}>{tab.label}</button>)}</div>
      <div className="min-h-96 space-y-5 p-5 sm:p-7">
        {activeTab === 'identity' && <section className="max-w-2xl space-y-5"><div><h2 className="text-lg font-semibold">Website details</h2><p className="mt-1 text-sm text-[var(--portal-muted)]">The name, logo and icon appear across the store, this portal, sign-in pages and receipts.</p></div><label className="block text-sm font-semibold">Website name<input required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-2 w-full rounded-xl border px-3 py-2.5 text-sm font-normal"/></label><CloudinaryImageField businessId={businessId} label="Store logo (URL or upload)" value={form.logoUrl ?? ''} onChange={(url) => setForm({ ...form, logoUrl: url || null })}/><CloudinaryImageField businessId={businessId} label="Favicon (URL or upload)" value={form.faviconUrl ?? ''} onChange={(url) => setForm({ ...form, faviconUrl: url || null })} accept="image/png,image/x-icon,image/vnd.microsoft.icon"/><label className="block text-sm font-semibold">Store description<textarea maxLength={500} rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="mt-2 w-full rounded-xl border px-3 py-2.5 text-sm font-normal"/></label></section>}
        {activeTab === 'hero' && imageItems('heroSlides', 'Home banner slides')}
        {activeTab === 'promos' && imageItems('promoCards', 'Brand promotions')}
        {activeTab === 'groups' && <section><div className="mb-5"><h2 className="text-lg font-semibold">Homepage product groups</h2><p className="mt-1 text-sm text-[var(--portal-muted)]">Search your published catalog and add only the products you want featured. Customers won’t see a full catalog checklist.</p></div><div className="space-y-4">{sectionNames.map(({ key, label }) => { const selected = products.filter((product) => form.homeSections[key].includes(product.id)); const results = products.filter((product) => !form.homeSections[key].includes(product.id) && `${product.name} ${product.sku}`.toLowerCase().includes(productQuery.toLowerCase())).slice(0, 8); return <article key={key} className="rounded-xl border p-4"><div className="flex items-center justify-between"><h3 className="text-sm font-semibold">{label}</h3><span className="rounded-full bg-[var(--portal-canvas)] px-2.5 py-1 text-xs text-[var(--portal-muted)]">{selected.length} selected</span></div><div className="mt-3 flex flex-wrap gap-2">{selected.map((product) => <span key={product.id} className="inline-flex items-center gap-2 rounded-full bg-[var(--portal-green-soft)] px-3 py-1.5 text-xs font-medium">{product.name}<button type="button" aria-label={`Remove ${product.name} from ${label}`} onClick={() => toggleProduct(key, product.id)} className="font-bold">×</button></span>)}{!selected.length && <p className="text-xs text-[var(--portal-muted)]">No products selected. Search below to add some.</p>}</div><div className="relative mt-4 max-w-xl"><input value={pickerSection === key ? productQuery : ''} onFocus={() => setPickerSection(key)} onChange={(event) => { setPickerSection(key); setProductQuery(event.target.value); }} placeholder={`Search published products for ${label.toLowerCase()}`} className="w-full rounded-xl border px-3 py-2.5 text-sm"/>{pickerSection === key && productQuery && <div className="absolute z-10 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border bg-card p-1 shadow-lg">{results.map((product) => <button key={product.id} type="button" onClick={() => { toggleProduct(key, product.id); setProductQuery(''); }} className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-[var(--portal-canvas)]"><span className="font-medium">{product.name}</span><span className="ml-2 text-xs text-[var(--portal-muted)]">{product.sku}</span></button>)}{!results.length && <p className="px-3 py-2 text-sm text-[var(--portal-muted)]">No matching products.</p>}</div>}</div></article>; })}</div></section>}
        {activeTab === 'access' && <section className="max-w-2xl"><h2 className="text-lg font-semibold">Storefront access</h2><p className="mt-1 text-sm text-[var(--portal-muted)]">Admin access is always enabled. Selected active managers can edit store identity, banners, promotions, and product groups.</p>{membership?.role === 'ADMIN' ? managers.length ? <div className="mt-5 divide-y rounded-xl border">{managers.map((manager) => <label key={manager.id} className="flex items-center gap-3 p-4 text-sm"><input type="checkbox" checked={form.managerMemberIds.includes(manager.id)} onChange={() => toggleManager(manager.id)} className="size-4 accent-[var(--portal-green)]"/><span><span className="block font-semibold">{manager.user.name}</span><span className="text-xs text-[var(--portal-muted)]">{manager.user.email}</span></span><span className="ml-auto text-xs text-[var(--portal-muted)]">{form.managerMemberIds.includes(manager.id) ? 'Can manage storefront' : 'No access'}</span></label>)}</div> : <p className="mt-5 rounded-xl border p-4 text-sm text-[var(--portal-muted)]">Create an active manager account before granting storefront access.</p> : <p className="mt-5 rounded-xl border p-4 text-sm text-[var(--portal-muted)]">Only an Admin can change manager access.</p>}</section>}
      </div><div className="flex items-center justify-between border-t bg-[var(--portal-canvas)] px-5 py-4"><p className="text-xs text-[var(--portal-muted)]">{slug ? `Store: ${slug}` : ''}</p><button type="submit" disabled={saving} className="rounded-xl bg-[var(--portal-solid)] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save changes'}</button></div></form>}</main>;
}
