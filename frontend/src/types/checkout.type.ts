import type { CheckoutChoice } from '@/schemas/checkout.schema';
import type { OrderStatus } from './order.type';
import type { StoreBranch } from './storefront.type';

export interface CheckoutItem {
  variantId: string;
  quantity: number;
}

export type CheckoutRequest = CheckoutChoice & { items: CheckoutItem[] };

export interface CheckoutQuote {
  /** The branch that hands over or sends the order. */
  branch: Pick<StoreBranch, 'id' | 'name' | 'code'>;
  deliveryPolicy: { policyId: string; name: string } | null;
  items: { variantId: string; productName: string; variantName: string; quantity: number; unitPrice: string; lineTotal: string; quantityAvailable: number; available: boolean }[];
  subtotal: string;
  discountTotal: string;
  deliveryCharge: string;
  grandTotal: string;
  valid: boolean;
}

export interface PlacedOrder {
  id: string;
  orderNumber: string;
  orderStatus: OrderStatus;
}
