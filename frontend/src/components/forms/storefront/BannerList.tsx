'use client';

import { MAX_BANNERS } from '@/schemas/business.schema';
import ImageField from '../ImageField';
import type { StorefrontFormApi } from './StorefrontForm';

const fields = [
  { name: 'title', placeholder: 'Title', maxLength: 140 },
  { name: 'subtitle', placeholder: 'Supporting text', maxLength: 300 },
] as const;
const linkFields = [
  { name: 'href', placeholder: 'Link, e.g. /shop', maxLength: 500 },
  { name: 'ctaLabel', placeholder: 'Button label', maxLength: 60 },
] as const;

const newBanner = () => ({ id: crypto.randomUUID(), title: '', subtitle: '', imageUrl: '', href: '/shop', ctaLabel: 'Shop now' });

interface BannerListProps {
  form: StorefrontFormApi;
  name: 'heroSlides' | 'promoCards';
  title: string;
  addLabel: string;
}

export default function BannerList({ form, name, title, addLabel }: BannerListProps) {
  return (
    <form.AppField name={name} mode="array">
      {(banners) => (
        <section className="rounded-xl border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[var(--portal-ink)]">{title}</h2>
              <p className="mt-1 text-xs text-[var(--portal-muted)]">Upload and preview each image before it is sent to Cloudinary.</p>
            </div>
            {banners.state.value.length < MAX_BANNERS ? (
              <button type="button" onClick={() => banners.pushValue(newBanner())} className="rounded-lg border px-3 py-2 text-xs font-semibold">{addLabel}</button>
            ) : (
              <p className="text-xs text-[var(--portal-muted)]">{MAX_BANNERS} is the most you can have.</p>
            )}
          </div>
          <div className="mt-4 space-y-4">
            {banners.state.value.map((banner, index) => (
              <article key={banner.id} className="space-y-3 rounded-xl bg-[var(--portal-canvas)] p-4">
                <div className="flex justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wide">{title} {index + 1}</p>
                  <button type="button" aria-label={`Remove ${title.toLowerCase()} ${index + 1}`} onClick={() => void banners.removeValue(index)} className="text-xs font-semibold text-red-700">Remove</button>
                </div>
                <form.AppField name={`${name}[${index}].imageUrl`}>{() => <ImageField label="Image" />}</form.AppField>
                {fields.map((input) => (
                  <form.AppField key={input.name} name={`${name}[${index}].${input.name}`}>{(field) => <field.FormField theme="banner" label={input.placeholder} hideLabel {...input} />}</form.AppField>
                ))}
                <div className="grid gap-2 sm:grid-cols-2">
                  {linkFields.map((input) => (
                    <form.AppField key={input.name} name={`${name}[${index}].${input.name}`}>{(field) => <field.FormField theme="banner" label={input.placeholder} hideLabel {...input} />}</form.AppField>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </form.AppField>
  );
}
