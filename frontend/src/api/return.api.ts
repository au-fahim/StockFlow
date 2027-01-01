import { api } from '@/libs/api';
import type { ReturnRequestInput } from '@/schemas/order.schema';
import type { ReturnRequest } from '@/types/return.type';

export const getMyReturns = () => api<ReturnRequest[]>('/returns?mine=true');

export const requestReturn = (request: ReturnRequestInput) => api('/returns', 'POST', request);
