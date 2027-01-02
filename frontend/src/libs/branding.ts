import { site } from '@/libs/site';
import type { Business } from '@/types/business.type';

export interface StorefrontBranding {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  faviconUrl: string | null;
  description: string;
  returnWindowDays: number;
}

export interface Brand {
  name: string;
  logoUrl: string | null;
}

export const brandOf = (branding: Brand | null): Brand => ({ name: branding?.name || site.name, logoUrl: branding?.logoUrl ?? null });

/** The website name and logo of the business open in the portal. */
export const businessBrand = (business: Business | null, fallback: Brand | null): Brand => {
  if (!business) return brandOf(fallback);
  const saved = (business.settings?.storefront ?? {}) as Partial<Brand>;
  return { name: saved.name || business.name, logoUrl: saved.logoUrl ?? null };
};
