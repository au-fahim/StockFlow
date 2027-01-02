import { api, apiPage, type Paging } from '@/libs/api';
import type { ReturnRequestInput } from '@/schemas/order.schema';
import type { InspectedItem } from '@/schemas/return.schema';
import type { ReturnRequest } from '@/types/return.type';
import { toQuery } from '@/utils/query';

export const getMyReturns = (paging: Paging) => apiPage<ReturnRequest[]>(`/returns?${toQuery({ mine: true, ...paging })}`);

export const requestReturn = (request: ReturnRequestInput) => api('/returns', 'POST', request);

/** The returns of a business at the branches the person may see. */
export const getReturns = (businessId: string, paging: Paging) => apiPage<ReturnRequest[]>(`/returns?${toQuery({ businessId, ...paging })}`);

export const inspectReturn = (returnId: string, items: InspectedItem[]) => api(`/returns/${returnId}/inspect`, 'POST', { items });

export const approveReturn = (returnId: string) => api(`/returns/${returnId}/approve`, 'POST');

export const rejectReturn = (returnId: string, note: string) => api(`/returns/${returnId}/reject`, 'POST', { note });

export const completeReturn = (returnId: string) => api(`/returns/${returnId}/complete`, 'POST');
