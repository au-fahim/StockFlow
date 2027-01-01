import { api } from '@/libs/api';
import type { RefundRequestInput } from '@/schemas/payment.schema';
import type { RefundStatus } from '@/types/payment.type';
import type { Refund } from '@/types/refund.type';

interface Moved {
  status: RefundStatus;
}

/** The latest 100 of all businesses where the person is an Admin. */
export const getRefunds = () => api<Refund[]>('/refunds');

export const requestRefund = (request: RefundRequestInput & { paymentId: string }) => api('/refunds', 'POST', request);

export const approveRefund = (refundId: string) => api<Moved>(`/refunds/${refundId}/approve`, 'POST');

export const rejectRefund = (refundId: string) => api<Moved>(`/refunds/${refundId}/reject`, 'POST');

/** Online payments answer PROCESSING while the payment service still works on the refund. */
export const processRefund = (refundId: string) => api<Moved>(`/refunds/${refundId}/process`, 'POST');

/** Settles a refund that got no answer, after looking it up in the merchant panel. */
export const resolveRefund = (refundId: string, sent: boolean) => api<Moved>(`/refunds/${refundId}/resolve`, 'POST', { sent });
