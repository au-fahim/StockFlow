import type { StorefrontBranding } from '@/libs/branding';

export interface StoreBranch {
  id: string;
  name: string;
  code: string;
  address: string | null;
  phone: string | null;
}

/** A hero slide or a promo card. */
export interface StoreBanner {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  href: string;
  ctaLabel: string;
}

export type HomeSectionName = 'highlighted' | 'trending' | 'newArrivals' | 'mostWanted' | 'hotSelling';

export interface Storefront extends StorefrontBranding {
  branches: StoreBranch[];
  heroSlides: StoreBanner[];
  promoCards: StoreBanner[];
  /** Product IDs for each group on the home page. */
  homeSections: Partial<Record<HomeSectionName, string[]>>;
}

export interface StoreCategory {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
}

export interface StoreVariant {
  id: string;
  variantName: string;
  attributes: unknown;
  price: string;
  availableQuantity: number;
}

export interface StoreProduct {
  id: string;
  name: string;
  slug: string;
  sku: string;
  description: string | null;
  category: Pick<StoreCategory, 'id' | 'name' | 'slug'>;
  images: { id: string; url: string; sortOrder: number }[];
  variants: StoreVariant[];
}

export interface ProductBranch extends Pick<StoreBranch, 'id' | 'name' | 'address'> {
  variants: { variantId: string; price: string; availableQuantity: number }[];
}

export interface StoreProductDetail extends StoreProduct {
  branches: ProductBranch[];
}

export type ProductSort = 'newest' | 'price' | 'price-desc' | 'name' | 'name-desc';

export interface ProductFilters {
  page?: number;
  limit?: number;
  sort?: ProductSort;
  search?: string;
  categoryId?: string;
  categorySlug?: string;
  minPrice?: string;
  maxPrice?: string;
  inStock?: boolean;
}

export interface ReviewPage {
  average: number | null;
  count: number;
  items: { id: string; name: string; rating: number; comment: string | null; updatedAt: string }[];
}

export interface MyReview {
  canReview: boolean;
  review: { rating: number; comment: string | null } | null;
}
