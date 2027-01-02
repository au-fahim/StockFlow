import { api } from '@/libs/api';
import type { ReturnRequestInput } from '@/schemas/order.schema';
import type { InspectedItem } from '@/schemas/return.schema';
import type { ReturnRequest } from '@/types/return.type';

export const getMyReturns = () => api<ReturnRequest[]>('/returns?mine=true');

export const requestReturn = (request: ReturnRequestInput) => api('/returns', 'POST', request);

/** The latest 100 that the person may see, of all their businesses. */
export const getReturns = () => api<ReturnRequest[]>('/returns');

export const inspectReturn = (returnId: string, items: InspectedItem[]) => api(`/returns/${returnId}/inspect`, 'POST', { items });

export const approveReturn = (returnId: string) => api(`/returns/${returnId}/approve`, 'POST');

export const rejectReturn = (returnId: string, note: string) => api(`/returns/${returnId}/reject`, 'POST', { note });

export const completeReturn = (returnId: string) => api(`/returns/${returnId}/complete`, 'POST');
