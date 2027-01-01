export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface PageMeta {
  page: number;
  limit: number;
  dataCount: number;
  totalPages: number;
}

interface Envelope<T> {
  data: T;
  meta?: PageMeta;
}

// These answer 401 for bad credentials, so refreshing the session cannot help.
const NO_REFRESH = ['/auth/login', '/auth/register', '/auth/forgot-password', '/auth/reset-password'];

// Refresh tokens rotate, so parallel 401s must share one refresh call.
let refreshing: Promise<boolean> | null = null;
const refreshSession = () => {
  refreshing ??= fetch('/api/v1/auth/refresh', { method: 'POST' })
    .then(async (response) => {
      // 409: another request or tab is renewing the session right now, so its new cookies arrive shortly.
      if (response.status === 409) await new Promise((resolve) => setTimeout(resolve, 800));
      return response.ok || response.status === 409;
    })
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
};

async function request<T>(path: string, method: string, body?: unknown, headers?: Record<string, string>): Promise<Envelope<T>> {
  const call = () =>
    fetch(`/api/v1${path}`, {
      method,
      headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  let response = await call();
  if (response.status === 401 && !NO_REFRESH.includes(path) && (await refreshSession())) response = await call();
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(json.message || `The server could not complete this request (error ${response.status}). Please try again.`, response.status);
  return json as Envelope<T>;
}

// Small client for the backend response envelope. Calls go through the /api/v1 rewrite.
export async function api<T = unknown>(path: string, method = 'GET', body?: unknown, headers?: Record<string, string>): Promise<T> {
  return (await request<T>(path, method, body, headers)).data;
}

/** Same as `api`, but keeps the pagination metadata of list endpoints. */
export const apiPage = <T,>(path: string) => request<T>(path, 'GET');

export const errorMessage = (error: unknown, fallback = 'Something went wrong. Try again.') =>
  error instanceof Error && error.message ? error.message : fallback;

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
  slug: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';
  settings: Record<string, unknown> | null;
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
  attributes?: Record<string, unknown> | null;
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
  subtotal: string;
  discountTotal: string;
  deliveryCharge: string;
  fulfillmentDetails: Record<string, string | null> | null;
  customerName: string | null;
  customerPhone: string | null;
  customer: { name: string; phone: string | null } | null;
  payments: { id: string; method: string; status: string; amount: string }[];
  statusHistory: { id: string; fromStatus: OrderStatus | null; toStatus: OrderStatus; reason: string | null; createdAt: string }[];
}

/** Till sales carry their own details; online orders use the delivery details, then the account. */
export const orderCustomer = (order: BusinessOrder) => ({
  name: order.customerName ?? order.fulfillmentDetails?.recipientName ?? order.customer?.name ?? null,
  phone: order.customerPhone ?? order.fulfillmentDetails?.phone ?? order.customer?.phone ?? null,
});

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
  providerRefundId: string | null;
  payment: { id: string; method: 'CASH' | 'COD' | 'PAY_AT_PICKUP' | 'ONLINE'; status: string; provider: string | null } | null;
}

export interface Suspension {
  id: string;
  branchId: string | null;
  reason: string;
  status: 'ACTIVE' | 'REVOKED' | 'EXPIRED';
  startsAt: string;
  endsAt: string | null;
  revokedAt: string | null;
  branch?: Pick<Branch, 'id' | 'name' | 'code'> | null;
  suspendedBy?: { user: { name: string } } | null;
}

export type MovementType = 'PURCHASE_RECEIPT' | 'POS_SALE' | 'ORDER_RESERVATION' | 'RESERVATION_RELEASE' | 'TRANSFER_DISPATCH' | 'TRANSFER_RECEIPT' | 'RETURN_RESTOCK' | 'STOCK_ADJUSTMENT';

export interface LedgerEntry {
  id: string;
  variantId: string;
  movementType: MovementType;
  quantityDelta: number;
  referenceType: string | null;
  referenceId: string | null;
  reason: string | null;
  createdAt: string;
}

export interface VariantAvailability {
  variantId: string;
  quantityAvailable: number;
  branches: { branch: Pick<Branch, 'id' | 'name' | 'code'>; quantityOnHand: number; quantityReserved: number; quantityDamaged: number; quantityAvailable: number }[];
}

export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUND_PENDING' | 'REFUNDED';

export interface Payment {
  id: string;
  orderId: string;
  method: 'CASH' | 'COD' | 'PAY_AT_PICKUP' | 'ONLINE';
  status: PaymentStatus;
  provider: 'stripe' | 'sslcommerz' | null;
  amount: string;
  paidAt: string | null;
  createdAt: string;
  refunds: { id: string; amount: string; status: RefundStatus; reason: string; createdAt: string }[];
}

export interface OrderPayments {
  items: Payment[];
  paymentStatus: PaymentStatus;
}

export type DeliveryAreaType = 'ALL' | 'REGION' | 'CITY' | 'POSTAL_CODE';

export interface DeliveryPolicy {
  id: string;
  branchId: string | null;
  name: string;
  areaType: DeliveryAreaType;
  areaValue: string | null;
  fee: string;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
  branch?: Pick<Branch, 'id' | 'name' | 'code'> | null;
}

export type DraftStatus = 'DRAFT' | 'IN_REVIEW' | 'APPROVED' | 'REJECTED';

export interface ProductDraft {
  id: string;
  jobId: string;
  requestedByUserId: string;
  suggestedCategoryId: string | null;
  productId: string | null;
  status: DraftStatus;
  title: string;
  description: string | null;
  attributes: Record<string, unknown> | null;
  tags: string[];
  seoTitle: string | null;
  seoDescription: string | null;
  sourceImageUrl: string | null;
  reviewNote: string | null;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  branch: Pick<Branch, 'id' | 'name' | 'code'> | null;
  actorUser: { id: string; name: string } | null;
  actorMember: { id: string; role: MembershipRole } | null;
}

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  message: string;
  readAt: string | null;
  createdAt: string;
}

export interface CustomerOrder {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  grandTotal: string;
  placedAt: string;
  returnStatus: string | null;
  canPay: boolean;
  canCancel: boolean;
  canReturn: boolean;
  items: { id: string; name: string; quantity: number; returnable: number }[];
}

export interface CustomerAddress {
  id: string;
  label: string | null;
  recipientName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  region: string | null;
  postalCode: string | null;
  isDefault: boolean;
}

export interface Wishlist {
  id: string;
  items: { id: string; variantId: string; variantName: string; product: { id: string; name: string; slug: string; sku: string; status: string; deletedAt: string | null } }[];
}

export interface CheckoutQuote {
  branch: Pick<Branch, 'id' | 'name' | 'code'>;
  deliveryPolicy: { policyId: string; name: string } | null;
  items: { variantId: string; productName: string; variantName: string; quantity: number; unitPrice: string; lineTotal: string; quantityAvailable: number; available: boolean }[];
  subtotal: string;
  discountTotal: string;
  deliveryCharge: string;
  grandTotal: string;
  valid: boolean;
}
