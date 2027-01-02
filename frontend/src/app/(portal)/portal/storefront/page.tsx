'use client';

import StorefrontForm from '@/components/forms/storefront/StorefrontForm';
import { usePortalAccess, usePortalBusiness } from '@/components/portal/PortalAccess';
import { PageHeader } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import { Loading } from '@/components/ui/States';
import { useMembers } from '@/hook/member.hook';
import { useAllProducts } from '@/hook/product.hook';
import type { Product } from '@/libs/api';
import type { StorefrontSettingsValues } from '@/schemas/business.schema';
import type { Business, StorefrontSettings } from '@/types/business.type';
import type { BusinessMember } from '@/types/member.type';

const box = 'rounded-2xl border bg-card p-6';

/** The saved settings without products and Managers that no longer exist, because the API refuses those. */
const settingsOf = ({ name, settings }: Business, products: Product[], managers: BusinessMember[]): StorefrontSettingsValues => {
  const saved = (settings?.storefront ?? {}) as Partial<StorefrontSettings>;
  const keep = (ids: string[] | undefined, existing: { id: string }[]) => (ids ?? []).filter((id) => existing.some((item) => item.id === id));
  const group = (key: keyof StorefrontSettings['homeSections']) => keep(saved.homeSections?.[key], products);
  return {
    name: saved.name ?? name,
    logoUrl: saved.logoUrl ?? '',
    faviconUrl: saved.faviconUrl ?? '',
    description: saved.description ?? '',
    heroSlides: saved.heroSlides ?? [],
    promoCards: saved.promoCards ?? [],
    homeSections: { highlighted: group('highlighted'), trending: group('trending'), newArrivals: group('newArrivals'), mostWanted: group('mostWanted'), hotSelling: group('hotSelling') },
    managerMemberIds: keep(saved.managerMemberIds, managers),
  };
};

export default function StorefrontSettingsPage() {
  const business = usePortalBusiness();
  const isAdmin = usePortalAccess().membership?.role === 'ADMIN';
  const products = useAllProducts();
  const managers = useMembers({ role: 'MANAGER', status: 'ACTIVE' }, isAdmin);
  const ready = products.data && (managers.data || !isAdmin);
  const error = products.error ?? managers.error;

  return (
    <div className="mx-auto w-full max-w-5xl">
      <PageHeader eyebrow="Store settings" title="Online storefront" description="Edit one part of your storefront at a time. Your changes save together." />
      {!ready && error && <ErrorState error={error} onRetry={() => void Promise.all([products, managers].filter((query) => query.isError).map((query) => query.refetch()))} className={`${box} text-red-700`} />}
      {!ready && !error && <Loading label="Loading storefront settings…" className={box} />}
      {ready && (
        <StorefrontForm
          business={business}
          saved={settingsOf(business, products.data, managers.data ?? [])}
          products={products.data.filter((product) => product.status === 'PUBLISHED')}
          managers={isAdmin ? managers.data ?? [] : null}
        />
      )}
    </div>
  );
}
