import type { BusinessOrder } from '@/types/business-order.type';
import type { Payment } from '@/types/payment.type';
import type { ReturnRequest } from '@/types/return.type';

/** Till sales carry their own details; online orders use the delivery details, then the account. */
export const orderCustomer = (order: BusinessOrder) => ({
  name: order.customerName ?? order.fulfillmentDetails?.recipientName ?? order.customer?.name ?? null,
  phone: order.customerPhone ?? order.fulfillmentDetails?.phone ?? order.customer?.phone ?? null,
});

type OrderItem = BusinessOrder['items'][number];

export const itemName = ({ productNameSnapshot, variantSnapshot }: OrderItem) =>
  `${productNameSnapshot}${variantSnapshot?.variantName ? ` · ${variantSnapshot.variantName}` : ''}`;

export const itemTotal = ({ unitPrice, quantity, discount }: OrderItem) => Number(unitPrice) * quantity - Number(discount);

export const returnItemName = ({ name, orderItemId, quantity }: ReturnRequest['items'][number]) => `${quantity} × ${name ?? `Order item ${orderItemId.slice(0, 8)}`}`;

/** What is left of a payment after the refunds that count. */
export const refundable = ({ amount, refunds }: Payment) => {
  const refunded = refunds.filter(({ status }) => status !== 'REJECTED' && status !== 'FAILED').reduce((sum, refund) => sum + Number(refund.amount), 0);
  return Math.round((Number(amount) - refunded) * 100) / 100;
};

export const providerName = (provider: string) => (provider === 'stripe' ? 'Stripe' : 'SSLCOMMERZ');
