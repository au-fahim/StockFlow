'use client';

import { Tabs } from '@base-ui/react/tabs';
import { revalidateLogic } from '@tanstack/react-form';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { useSaveStorefront } from '@/hook/business.hook';
import { useAppForm } from '@/hook/form.hook';
import type { Product } from '@/libs/api';
import { storefrontSettingsSchema, type StorefrontSettingsValues } from '@/schemas/business.schema';
import type { Business } from '@/types/business.type';
import type { BusinessMember } from '@/types/member.type';
import type { HomeSectionName } from '@/types/storefront.type';
import { resetAfterSave } from '@/utils/reset-form';
import BannerList from './BannerList';
import ImageField from '../ImageField';
import ManagerAccess from './ManagerAccess';
import ProductGroupField from './ProductGroupField';

const tabs = [
  { id: 'identity', label: 'Website identity' },
  { id: 'hero', label: 'Home banner' },
  { id: 'promos', label: 'Brand promotions' },
  { id: 'groups', label: 'Product groups' },
  { id: 'access', label: 'Access management' },
] as const;
type TabName = (typeof tabs)[number]['id'];

/** Settings that are not listed here are on the first tab. */
const tabOf: Partial<Record<PropertyKey, TabName>> = { heroSlides: 'hero', promoCards: 'promos', homeSections: 'groups', managerMemberIds: 'access' };

const groups: { key: HomeSectionName; label: string }[] = [
  { key: 'highlighted', label: 'Highlighted products' },
  { key: 'trending', label: 'Trending products' },
  { key: 'newArrivals', label: 'New arrivals' },
  { key: 'mostWanted', label: 'Most wanted' },
  { key: 'hotSelling', label: 'Hot selling' },
];

const useStorefrontForm = (saved: StorefrontSettingsValues, onSubmit: (values: StorefrontSettingsValues, done: () => void) => void, onProblem: (tab: TabName) => void) =>
  useAppForm({
    defaultValues: saved,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: storefrontSettingsSchema },
    onSubmit: ({ value, formApi }) => onSubmit(value, () => resetAfterSave(formApi, value, value)),
    onSubmitInvalid: ({ value }) => {
      const first = storefrontSettingsSchema.safeParse(value).error?.issues[0]?.path[0];
      if (first !== undefined) onProblem(tabOf[first] ?? 'identity');
    },
  });

export type StorefrontFormApi = ReturnType<typeof useStorefrontForm>;

interface StorefrontFormProps {
  business: Business;
  saved: StorefrontSettingsValues;
  products: Product[];
  /** Null when the person may not change who else can edit the storefront. */
  managers: BusinessMember[] | null;
}

export default function StorefrontForm({ business, saved, products, managers }: StorefrontFormProps) {
  const save = useSaveStorefront(business.id);
  const [tab, setTab] = useState<TabName>('identity');
  const form = useStorefrontForm(
    saved,
    (value, done) => {
      const values = storefrontSettingsSchema.parse(value);
      save.mutate({ ...values, managerMemberIds: managers ? values.managerMemberIds : undefined }, { onSuccess: done });
    },
    // The form focuses its first wrong field next, which must be visible by then.
    (wrongTab) => flushSync(() => setTab(wrongTab)),
  );

  return (
    <form.AppForm>
      <form.Form className="overflow-hidden rounded-2xl border bg-card shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]">
        <Tabs.Root value={tab} onValueChange={setTab}>
          <Tabs.List aria-label="Storefront settings" className="no-scrollbar flex gap-1 overflow-x-auto border-b bg-[var(--portal-canvas)] p-2">
            {tabs.map(({ id, label }) => (
              <Tabs.Tab key={id} value={id} className={({ active }) => `shrink-0 rounded-xl px-4 py-2.5 text-sm font-semibold ${active ? 'bg-card text-[var(--portal-ink)] shadow-sm' : 'text-[var(--portal-muted)] hover:bg-white/70'}`}>{label}</Tabs.Tab>
            ))}
          </Tabs.List>
          <div className="min-h-96 p-5 sm:p-7">
            <Tabs.Panel value="identity" keepMounted>
              <section className="max-w-2xl space-y-5">
                <div>
                  <h2 className="text-lg font-semibold">Website details</h2>
                  <p className="mt-1 text-sm text-[var(--portal-muted)]">The name, logo and icon appear across the store, this portal, sign-in pages and receipts.</p>
                </div>
                <form.AppField name="name">{(field) => <field.FormField theme="settings" label="Website name" maxLength={120} />}</form.AppField>
                <form.AppField name="logoUrl">{() => <ImageField label="Store logo (URL or upload)" />}</form.AppField>
                <form.AppField name="faviconUrl">{() => <ImageField label="Favicon (URL or upload)" accept="image/png,image/x-icon,image/vnd.microsoft.icon" />}</form.AppField>
                <form.AppField name="description">{(field) => <field.FormTextarea theme="settings" label="Store description" maxLength={500} />}</form.AppField>
              </section>
            </Tabs.Panel>
            <Tabs.Panel value="hero" keepMounted><BannerList form={form} name="heroSlides" title="Home banner slides" addLabel="Add slide" /></Tabs.Panel>
            <Tabs.Panel value="promos" keepMounted><BannerList form={form} name="promoCards" title="Brand promotions" addLabel="Add promotion" /></Tabs.Panel>
            <Tabs.Panel value="groups" keepMounted>
              <div className="mb-5">
                <h2 className="text-lg font-semibold">Homepage product groups</h2>
                <p className="mt-1 text-sm text-[var(--portal-muted)]">Search your published catalog and add only the products you want featured. Customers won’t see a full catalog checklist.</p>
              </div>
              <div className="space-y-4">
                {groups.map(({ key, label }) => (
                  <form.AppField key={key} name={`homeSections.${key}`}>{() => <ProductGroupField label={label} products={products} />}</form.AppField>
                ))}
              </div>
            </Tabs.Panel>
            <Tabs.Panel value="access" keepMounted><ManagerAccess form={form} managers={managers} /></Tabs.Panel>
          </div>
        </Tabs.Root>
        <div className="flex items-center justify-between border-t bg-[var(--portal-canvas)] px-5 py-4">
          <p className="text-xs text-[var(--portal-muted)]">Store: {business.slug}</p>
          <button type="submit" disabled={save.isPending} className="rounded-xl bg-[var(--portal-solid)] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{save.isPending ? 'Saving…' : 'Save changes'}</button>
        </div>
      </form.Form>
    </form.AppForm>
  );
}
