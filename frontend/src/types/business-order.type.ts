import type { OrderStatus } from '@/types/order.type';

/** An order as the team of the business sees it. */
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

export interface BusinessOrderFilters {
  page: number;
  limit: number;
  status?: OrderStatus;
  source?: BusinessOrder['source'];
  branchId?: string;
}

export interface OrderMove {
  status: OrderStatus;
  /** Required to reject or cancel an order, and when a delivery failed. */
  reason?: string;
}
