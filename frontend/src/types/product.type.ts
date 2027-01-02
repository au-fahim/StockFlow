export type Attributes = Record<string, unknown>;

export interface Category {
  id: string;
  businessId: string;
  name: string;
  slug: string;
  parentId: string | null;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface ProductVariant {
  id: string;
  productId: string;
  variantName: string;
  attributes?: Attributes | null;
  barcode: string | null;
  basePrice: string;
  costPrice: string | null;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface ProductImage {
  id: string;
  url: string;
  sortOrder: number;
}

/** Archived products are never sent, so the catalog does not have to handle them. */
export type ProductStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export interface Product {
  id: string;
  businessId: string;
  categoryId: string;
  name: string;
  slug: string;
  sku: string;
  description: string | null;
  status: ProductStatus;
  category: Pick<Category, 'id' | 'name'>;
  variants: ProductVariant[];
  images: ProductImage[];
}

export interface ProductListFilters {
  page: number;
  limit: number;
  search?: string;
}

export interface BranchProductAvailability {
  branchId: string;
  branchName: string;
  branchCode: string;
  isAvailable: boolean;
  status: 'ACTIVE' | 'INACTIVE' | null;
}
