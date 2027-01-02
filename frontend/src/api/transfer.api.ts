import { api, apiPage } from '@/libs/api';
import type { ReceivedItem } from '@/schemas/receiving.schema';
import type { TransferInput } from '@/schemas/transfer.schema';
import type { StockTransfer, TransferFilters } from '@/types/transfer.type';
import { toQuery } from '@/utils/query';

const all = (businessId: string) => `/businesses/${businessId}/stock-transfers`;
const one = (businessId: string, transferId: string) => `${all(businessId)}/${transferId}`;

export const getTransfers = (businessId: string, filters: TransferFilters) => apiPage<StockTransfer[]>(`${all(businessId)}?${toQuery(filters)}`);

export const getTransfer = (businessId: string, transferId: string) => api<StockTransfer>(one(businessId, transferId));

export const requestTransfer = (businessId: string, values: TransferInput) => api(all(businessId), 'POST', values);

export const approveTransfer = (businessId: string, transferId: string) => api(`${one(businessId, transferId)}/approve`, 'POST');

export const rejectTransfer = (businessId: string, transferId: string, reason: string) => api(`${one(businessId, transferId)}/reject`, 'POST', { reason });

export const cancelTransfer = (businessId: string, transferId: string) => api(`${one(businessId, transferId)}/cancel`, 'POST');

export const dispatchTransfer = (businessId: string, transferId: string, items: { itemId: string; dispatchedQty: number }[]) =>
  api(`${one(businessId, transferId)}/dispatch`, 'POST', { items });

/** The API accepts only the lines of which something arrived. */
export const receiveTransfer = (businessId: string, transferId: string, items: ReceivedItem[]) =>
  api(`${one(businessId, transferId)}/receive`, 'POST', { items: items.filter(({ receivedQty }) => receivedQty > 0) });

export const reportTransferIssue = (businessId: string, transferId: string, reason: string) =>
  api(`${one(businessId, transferId)}/report-discrepancy`, 'POST', { reason });
