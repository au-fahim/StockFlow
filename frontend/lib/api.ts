// Small client for the backend response envelope. Calls go through the /api/v1 rewrite.
export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;

  constructor(message: string, status = 500, errors?: Record<string, string[]>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }
}

const NO_REFRESH_PATHS = new Set([
  '/auth/login',
  '/auth/register',
  '/auth/register/verify',
  '/auth/register/resend',
  '/auth/forgot-password',
  '/auth/reset-password',
]);

export async function api<T = unknown>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const call = () =>
    fetch(`/api/v1${path}`, {
      method,
      ...(body !== undefined
        ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
        : {}),
    });
  let response = await call();
  if (response.status === 401 && !NO_REFRESH_PATHS.has(path)) {
    const refreshed = await fetch('/api/v1/auth/refresh', { method: 'POST' });
    if (refreshed.ok) response = await call();
  }
  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    const fallback =
      response.status >= 500
        ? 'Unable to reach the server. Please try again.'
        : 'Request failed';
    throw new ApiError(json.message || fallback, response.status, json.errors);
  }
  return json.data as T;
}

export type MembershipRole = 'ADMIN' | 'MANAGER' | 'STAFF';

export interface Membership {
  id: string;
  businessId: string;
  role: MembershipRole;
  branchIds: string[];
}

export type BusinessRole = MembershipRole;

export interface BusinessMembership extends Membership {
  businessName?: string;
  status?: string;
}

export interface Me {
  userId: string;
  sessionId?: string;
  name: string;
  email: string;
  memberships: BusinessMembership[];
  /** Compatibility field returned only when the user has exactly one active membership. */
  membership: BusinessMembership | null;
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

export interface BranchProductAvailability {
  branchId: string;
  branchName: string;
  branchCode: string;
  isAvailable: boolean;
  status: 'ACTIVE' | 'INACTIVE' | null;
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

export type OrderStatus = 'PENDING_BRANCH_CONFIRMATION' | 'CONFIRMED' | 'PROCESSING' | 'READY_FOR_PICKUP' | 'OUT_FOR_DELIVERY' | 'COMPLETED' | 'REJECTED' | 'CANCELLED' | 'EXPIRED' | 'DELIVERY_FAILED';

export interface BusinessOrder {
  id: string;
  orderNumber: string;
  source: 'ONLINE' | 'POS';
  branchId: string;
  fulfillmentType: 'PICKUP' | 'DELIVERY' | 'IN_STORE';
  orderStatus: OrderStatus;
  grandTotal: string;
  placedAt: string;
  items: { id: string; productNameSnapshot: string; skuSnapshot: string; variantSnapshot: { variantName?: string } | null; unitPrice: string; quantity: number; discount: string }[];
  payments: { id: string; method: string; status: string; amount: string }[];
  statusHistory: { id: string; fromStatus: OrderStatus | null; toStatus: OrderStatus; reason: string | null; createdAt: string }[];
}

export interface PosProduct {
  productId: string;
  productName: string;
  sku: string;
  variantId: string;
  variantName: string;
  barcode: string | null;
  price: string;
  quantityAvailable: number;
  images: { id: string; url: string; sortOrder: number }[];
}

export interface PosCartValidation {
  valid: boolean;
  items: { variantId: string; productName: string; sku: string; variantName: string; unitPrice: string; quantity: number; quantityAvailable: number; available: boolean; lineTotal: string }[];
  subtotal: string;
  discountTotal: string;
  grandTotal: string;
}

export interface PosSummary {
  date: string;
  branchId: string;
  completedSales: number;
  grossSales: string;
  payments: { method: string; status: string; _sum: { amount: string | null }; _count: { id: number } }[];
}

export type StockTransferStatus = 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'DISPATCHED' | 'PARTIALLY_RECEIVED' | 'RECEIVED' | 'DISCREPANCY' | 'CANCELLED';

export interface StockTransferItem {
  id: string;
  transferId: string;
  variantId: string;
  requestedQty: number;
  approvedQty: number | null;
  dispatchedQty: number;
  receivedQty: number;
  acceptedQty: number;
  damagedQty: number;
}

export interface StockTransfer {
  id: string;
  sourceBranchId: string;
  destinationBranchId: string;
  requestedById: string;
  status: StockTransferStatus;
  reason: string | null;
  decisionReason: string | null;
  createdAt: string;
  items: StockTransferItem[];
  events?: { id: string; eventType: string; reason: string | null; createdAt: string }[];
}

export interface Supplier {
  id: string;
  businessId: string;
  name: string;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  notes: string | null;
  status: 'ACTIVE' | 'INACTIVE';
}

export type PurchaseOrderStatus = 'DRAFT' | 'APPROVED' | 'PARTIALLY_RECEIVED' | 'RECEIVED' | 'CANCELLED';
export interface PurchaseOrder {
  id: string;
  supplierId: string;
  destinationBranchId: string;
  status: PurchaseOrderStatus;
  notes: string | null;
  createdAt: string;
  supplier: Pick<Supplier, 'id' | 'name'>;
  destinationBranch: Pick<Branch, 'id' | 'name' | 'code'>;
  items: { id: string; variantId: string; quantity: number; unitCost: string; variant: { id: string; variantName: string; product: { id: string; name: string; sku: string } } }[];
  goodsReceipts: { id: string; status: GoodsReceiptStatus; createdAt: string }[];
}

export type GoodsReceiptStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'DISCREPANCY';
export interface GoodsReceipt {
  id: string;
  purchaseOrderId: string;
  branchId: string;
  status: GoodsReceiptStatus;
  discrepancyReason: string | null;
  createdAt: string;
  purchaseOrder: { id: string; status: PurchaseOrderStatus; supplierId: string; destinationBranchId: string };
  branch: Pick<Branch, 'id' | 'name' | 'code'>;
  items: { id: string; variantId: string; expectedQty: number; receivedQty: number; acceptedQty: number; damagedQty: number; reason: string | null; variant: { id: string; variantName: string; product: { id: string; name: string; sku: string } } }[];
}

export type ReturnStatus = 'REQUESTED' | 'INSPECTED' | 'APPROVED' | 'REJECTED' | 'COMPLETED' | 'CANCELLED';
export interface ReturnRequest {
  id: string;
  businessId: string;
  branchId: string;
  orderId: string;
  orderNumber?: string;
  customerId: string;
  reason: string;
  status: ReturnStatus;
  note: string | null;
  createdAt: string;
  items: { id: string; orderItemId: string; quantity: number; condition: 'SELLABLE' | 'DAMAGED' | null; name?: string }[];
}

export type RefundStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
export interface RefundRecord {
  id: string;
  businessId: string;
  orderId: string;
  orderNumber?: string;
  returnRequestId: string | null;
  paymentId: string | null;
  amount: string;
  reason: string;
  status: RefundStatus;
  createdAt: string;
}

export interface RefundDetails extends RefundRecord {
  payment: { id: string; method: 'CASH' | 'COD' | 'PAY_AT_PICKUP' | 'ONLINE'; status: string } | null;
}
