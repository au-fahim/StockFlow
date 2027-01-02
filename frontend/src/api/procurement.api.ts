import { api, apiPage } from '@/libs/api';
import type { NewSupplierInput, PurchaseOrderInput, SupplierInput } from '@/schemas/procurement.schema';
import type { ReceivedItem } from '@/schemas/receiving.schema';
import type { GoodsReceipt, GoodsReceiptFilters, PurchaseOrder, PurchaseOrderFilters, Supplier } from '@/types/procurement.type';
import { toQuery } from '@/utils/query';

const suppliers = (businessId: string) => `/businesses/${businessId}/suppliers`;
const orders = (businessId: string) => `/businesses/${businessId}/purchase-orders`;
const receipts = (businessId: string) => `/businesses/${businessId}/goods-receipts`;

export const getSuppliers = (businessId: string, paging: { page: number; limit: number }) => apiPage<Supplier[]>(`${suppliers(businessId)}?${toQuery(paging)}`);

export const getSupplier = (businessId: string, supplierId: string) => api<Supplier>(`${suppliers(businessId)}/${supplierId}`);

export const createSupplier = (businessId: string, values: NewSupplierInput) => api<Supplier>(suppliers(businessId), 'POST', values);

export const updateSupplier = (businessId: string, supplierId: string, values: SupplierInput) => api(`${suppliers(businessId)}/${supplierId}`, 'PATCH', values);

export const deactivateSupplier = (businessId: string, supplierId: string) => api(`${suppliers(businessId)}/${supplierId}/deactivate`, 'POST');

export const getPurchaseOrders = (businessId: string, filters: PurchaseOrderFilters) => apiPage<PurchaseOrder[]>(`${orders(businessId)}?${toQuery(filters)}`);

export const getPurchaseOrder = (businessId: string, orderId: string) => api<PurchaseOrder>(`${orders(businessId)}/${orderId}`);

export const createPurchaseOrder = (businessId: string, values: PurchaseOrderInput) => api(orders(businessId), 'POST', values);

export const updatePurchaseOrder = (businessId: string, orderId: string, values: PurchaseOrderInput) => api(`${orders(businessId)}/${orderId}`, 'PATCH', values);

export const approvePurchaseOrder = (businessId: string, orderId: string) => api(`${orders(businessId)}/${orderId}/approve`, 'POST');

export const cancelPurchaseOrder = (businessId: string, orderId: string) => api(`${orders(businessId)}/${orderId}/cancel`, 'POST');

export const getGoodsReceipts = (businessId: string, filters: GoodsReceiptFilters) => apiPage<GoodsReceipt[]>(`${receipts(businessId)}?${toQuery(filters)}`);

export const getGoodsReceipt = (businessId: string, receiptId: string) => api<GoodsReceipt>(`${receipts(businessId)}/${receiptId}`);

export const startGoodsReceipt = (businessId: string, purchaseOrderId: string) => api<GoodsReceipt>(receipts(businessId), 'POST', { purchaseOrderId });

export const submitGoodsReceipt = (businessId: string, receiptId: string, items: ReceivedItem[]) => api(`${receipts(businessId)}/${receiptId}/submit`, 'POST', { items });

export const approveGoodsReceipt = (businessId: string, receiptId: string) => api(`${receipts(businessId)}/${receiptId}/approve`, 'POST');

export const reportReceiptIssue = (businessId: string, receiptId: string, reason: string) =>
  api(`${receipts(businessId)}/${receiptId}/report-discrepancy`, 'POST', { reason });
