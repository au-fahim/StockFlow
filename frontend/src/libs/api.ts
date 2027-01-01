import type { MembershipRole } from '@/types/auth.type';
import type { Branch } from '@/types/business.type';
import type { OrderStatus } from '@/types/order.type';
import type { RefundStatus } from '@/types/payment.type';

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

/** True when the server no longer knows the person, even after renewing the session. */
export const isSignedOut = (error: unknown) => error instanceof ApiError && error.status === 401;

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

export type { Me, Membership, MembershipRole } from '@/types/auth.type';
export type { OrderStatus } from '@/types/order.type';
export type { OrderPayments, Payment } from '@/types/payment.type';
export type { Product } from '@/types/product.type';
export type { ReturnRequest } from '@/types/return.type';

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
