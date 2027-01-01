import type { HomeSectionName, StoreBanner } from '@/types/storefront.type';

export interface Business {
  id: string;
  name: string;
  slug: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';
  settings: Record<string, unknown> | null;
}

export type BranchStatus = 'ACTIVE' | 'INACTIVE';

export interface Branch {
  id: string;
  businessId: string;
  name: string;
  code: string;
  address: string | null;
  phone: string | null;
  status: BranchStatus;
}

export type BranchName = Pick<Branch, 'id' | 'name' | 'code'>;

/** Saved in the business settings under `storefront`. Any part can be missing until the first save. */
export interface StorefrontSettings {
  name: string;
  logoUrl: string | null;
  faviconUrl: string | null;
  description: string;
  managerMemberIds: string[];
  heroSlides: StoreBanner[];
  promoCards: StoreBanner[];
  homeSections: Record<HomeSectionName, string[]>;
}
