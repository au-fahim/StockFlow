import type { Payment, RefundStatus } from '@/types/payment.type';

export interface Refund {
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
  providerRefundId: string | null;
  payment: Pick<Payment, 'id' | 'method' | 'status' | 'provider'> | null;
}
