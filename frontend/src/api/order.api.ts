import { api, apiPage, type Paging } from '@/libs/api';
import type { CustomerOrder } from '@/types/order.type';
import type { OrderPayments } from '@/types/payment.type';
import { toQuery } from '@/utils/query';

/** Newest first. An order number gives that order only. */
export const getMyOrders = (filters: Paging & { orderNumber?: string }) => apiPage<CustomerOrder[]>(`/me/orders?${toQuery(filters)}`);

export const getMyOrder = (orderId: string) => api<CustomerOrder>(`/me/orders/${orderId}`);

export const cancelOrder = (orderId: string) => api(`/me/orders/${orderId}/cancel`, 'POST');

export const getOrderPayments = (orderId: string) => api<OrderPayments>(`/orders/${orderId}/payments`);
