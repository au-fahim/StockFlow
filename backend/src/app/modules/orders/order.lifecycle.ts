import type { FulfillmentStatus, OrderStatus } from '../../../generated/prisma/client';

/** Section 9.1 of docs/system-architecture.md. Statuses without an entry are final. */
const NEXT: Partial<Record<OrderStatus, readonly OrderStatus[]>> = {
  PENDING_BRANCH_CONFIRMATION: ['CONFIRMED', 'REJECTED', 'CANCELLED', 'EXPIRED'],
  CONFIRMED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['READY_FOR_PICKUP', 'OUT_FOR_DELIVERY', 'CANCELLED'],
  READY_FOR_PICKUP: ['COMPLETED', 'CANCELLED'],
  OUT_FOR_DELIVERY: ['COMPLETED', 'DELIVERY_FAILED'],
};

export const canMove = (from: OrderStatus, to: OrderStatus) => NEXT[from]?.includes(to) ?? false;

/** The order ended without a sale: stock is released and paid money is refunded. */
export const isClosedWithoutSale = (status: OrderStatus) =>
  ['REJECTED', 'CANCELLED', 'EXPIRED', 'DELIVERY_FAILED'].includes(status);

export const FULFILLMENT_STATUS: Partial<Record<OrderStatus, FulfillmentStatus>> = {
  READY_FOR_PICKUP: 'READY_FOR_PICKUP',
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  COMPLETED: 'COMPLETED',
  DELIVERY_FAILED: 'FAILED',
  REJECTED: 'CANCELLED',
  CANCELLED: 'CANCELLED',
  EXPIRED: 'CANCELLED',
};
