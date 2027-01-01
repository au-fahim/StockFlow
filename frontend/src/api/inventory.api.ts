import { api, apiPage } from '@/libs/api';
import type { StockAdjustmentInput } from '@/schemas/inventory.schema';
import type { AdjustmentFilters, InventoryRecord, LedgerEntry, LedgerFilters, StockAdjustmentRequest, StockBalance, VariantAvailability } from '@/types/inventory.type';
import { toQuery } from '@/utils/query';

const branch = (businessId: string, branchId: string) => `/businesses/${businessId}/branches/${branchId}`;
const adjustments = (businessId: string) => `/businesses/${businessId}/stock-adjustment-requests`;

export const getBranchStock = (businessId: string, branchId: string, paging: { page: number; limit: number }) =>
  apiPage<InventoryRecord[]>(`${branch(businessId, branchId)}/inventory?${toQuery(paging)}`);

export const getStockBalance = (businessId: string, branchId: string, variantId: string) =>
  api<StockBalance>(`${branch(businessId, branchId)}/inventory/${variantId}`);

export const getVariantAvailability = (businessId: string, variantId: string) =>
  api<VariantAvailability>(`/businesses/${businessId}/inventory/variants/${variantId}/availability`);

export const getStockLedger = (businessId: string, branchId: string, filters: LedgerFilters) =>
  apiPage<LedgerEntry[]>(`${branch(businessId, branchId)}/inventory-ledger?${toQuery(filters)}`);

export const getAdjustments = (businessId: string, filters: AdjustmentFilters) =>
  apiPage<StockAdjustmentRequest[]>(`${adjustments(businessId)}?${toQuery(filters)}`);

export const requestAdjustment = (businessId: string, values: StockAdjustmentInput & { branchId: string; variantId: string }) =>
  api(adjustments(businessId), 'POST', values);

export const approveAdjustment = (businessId: string, requestId: string) => api(`${adjustments(businessId)}/${requestId}/approve`, 'POST');

export const rejectAdjustment = (businessId: string, requestId: string, reason: string) =>
  api(`${adjustments(businessId)}/${requestId}/reject`, 'POST', { reason });
