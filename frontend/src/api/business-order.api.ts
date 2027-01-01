import { api, apiPage } from '@/libs/api';
import type { BusinessOrder, BusinessOrderFilters, OrderMove } from '@/types/business-order.type';
import type { OrderStatus } from '@/types/order.type';
import { toQuery } from '@/utils/query';

const all = (businessId: string) => `/businesses/${businessId}/orders`;
const one = (businessId: string, orderId: string) => `${all(businessId)}/${orderId}`;

export const getBusinessOrders = (businessId: string, filters: BusinessOrderFilters) => apiPage<BusinessOrder[]>(`${all(businessId)}?${toQuery(filters)}`);

export const getBusinessOrder = (businessId: string, orderId: string) => api<BusinessOrder>(one(businessId, orderId));

export const getReceipt = (businessId: string, orderId: string) => api<BusinessOrder>(`/businesses/${businessId}/pos/orders/${orderId}/receipt`);

/** The moves with an address of their own. */
const addresses: Partial<Record<OrderStatus, string>> = { CONFIRMED: 'confirm', REJECTED: 'reject', CANCELLED: 'cancel' };

export const moveOrder = (businessId: string, orderId: string, { status, reason }: OrderMove) => {
  const address = addresses[status];
  return address
    ? api(`${one(businessId, orderId)}/${address}`, 'POST', reason === undefined ? undefined : { reason })
    : api(`${one(businessId, orderId)}/status`, 'PATCH', { status, reason });
};
