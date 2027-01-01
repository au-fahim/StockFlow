/** An online way to pay. */
export type PayProvider = 'stripe' | 'sslcommerz';

export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUND_PENDING' | 'REFUNDED';

export type RefundStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export interface Payment {
  id: string;
  orderId: string;
  method: 'CASH' | 'COD' | 'PAY_AT_PICKUP' | 'ONLINE';
  status: PaymentStatus;
  provider: PayProvider | null;
  amount: string;
  paidAt: string | null;
  createdAt: string;
  refunds: { id: string; amount: string; status: RefundStatus; reason: string; createdAt: string }[];
}

export interface OrderPayments {
  items: Payment[];
  paymentStatus: PaymentStatus;
}
