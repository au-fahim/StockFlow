import { api } from '@/libs/api';
import type { CustomerOrder } from '@/types/order.type';
import type { OrderPayments } from '@/types/payment.type';

/** The latest 50. The server has no address for older orders, or for a single one. */
export const getMyOrders = () => api<CustomerOrder[]>('/me/orders');

export const cancelOrder = (orderId: string) => api(`/me/orders/${orderId}/cancel`, 'POST');

export const getOrderPayments = (orderId: string) => api<OrderPayments>(`/orders/${orderId}/payments`);
