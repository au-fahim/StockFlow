export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

// Small client for the backend response envelope. Calls go through the /api/v1 rewrite.
export async function api<T = unknown>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const call = () =>
    fetch(`/api/v1${path}`, {
      method,
      ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
    });
  let response = await call();
  if (response.status === 401 && !['/auth/login', '/auth/register'].includes(path)) {
    const refreshed = await fetch('/api/v1/auth/refresh', { method: 'POST' });
    if (refreshed.ok) response = await call();
  }
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(json.message || 'Request failed', response.status);
  return json.data as T;
}

export type MembershipRole = 'ADMIN' | 'MANAGER' | 'STAFF';

export interface Membership {
  id: string;
  businessId: string;
  role: MembershipRole;
  branchIds: string[];
}

export interface Me {
  userId: string;
  name: string;
  email: string;
  memberships: Membership[];
  /** Compatibility field returned only when the user has exactly one active membership. */
  membership: Membership | null;
}

export interface Business {
  id: string;
  name: string;
}

export interface Branch {
  id: string;
  businessId: string;
  name: string;
  code: string;
  address: string | null;
  phone: string | null;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface BusinessMember {
  id: string;
  businessId: string;
  role: MembershipRole;
  status: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED' | 'REMOVED';
  joinedAt: string;
  user: { id: string; name: string; email: string; phone: string | null };
  assignments: BranchAssignment[];
}

export interface BranchAssignment {
  id: string;
  businessId: string;
  businessMemberId: string;
  branchId: string;
  status: 'ACTIVE' | 'ENDED';
  activeFrom: string;
  activeTo: string | null;
  businessMember?: Pick<BusinessMember, 'id' | 'role' | 'status' | 'user'>;
  branch?: Pick<Branch, 'id' | 'name' | 'code'>;
}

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
  barcode: string | null;
  basePrice: string;
  costPrice: string | null;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface Product {
  id: string;
  businessId: string;
  categoryId: string;
  name: string;
  slug: string;
  sku: string;
  description: string | null;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  category: Pick<Category, 'id' | 'name'>;
  variants: ProductVariant[];
  images: { id: string; url: string; sortOrder: number }[];
}

export interface InventoryRecord {
  id: string | null;
  branchId: string;
  variantId: string;
  quantityOnHand: number;
  quantityReserved: number;
  quantityDamaged: number;
  quantityAvailable: number;
  lowStockThreshold: number | null;
  isLowStock: boolean;
  updatedAt: string | null;
  product: Pick<Product, 'id' | 'name' | 'sku'>;
  variant: Pick<ProductVariant, 'id' | 'variantName' | 'barcode'>;
}

export type StockAdjustmentStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface StockAdjustmentRequest {
  id: string;
  branchId: string;
  variantId: string;
  requestedById: string;
  requestedDelta: number;
  reason: string;
  status: StockAdjustmentStatus;
  decisionReason: string | null;
  createdAt: string;
  resolvedAt: string | null;
}
