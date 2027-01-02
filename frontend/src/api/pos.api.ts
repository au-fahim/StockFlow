import { api, apiPage } from '@/libs/api';
import type { SaleInput } from '@/schemas/pos.schema';
import type { BusinessOrder } from '@/types/business-order.type';
import type { PosCartValidation, PosProduct, PosProductFilters, PosSummary } from '@/types/pos.type';
import { toQuery } from '@/utils/query';

const till = (businessId: string, branchId: string) => `/businesses/${businessId}/branches/${branchId}/pos`;

export const getPosProducts = (businessId: string, branchId: string, filters: PosProductFilters) =>
  apiPage<PosProduct[]>(`${till(businessId, branchId)}/products?${toQuery(filters)}`);

export const getProductByBarcode = (businessId: string, branchId: string, barcode: string) =>
  api<PosProduct>(`${till(businessId, branchId)}/barcode/${encodeURIComponent(barcode)}`);

export const getPosSummary = (businessId: string, branchId: string) => api<PosSummary>(`${till(businessId, branchId)}/summary`);

export const validateCart = (businessId: string, branchId: string, items: SaleInput['items']) =>
  api<PosCartValidation>(`${till(businessId, branchId)}/cart-validation`, 'POST', { items });

/** Sending the same `idempotencyKey` again returns the first sale instead of making another. */
export const createSale = (businessId: string, sale: SaleInput & { branchId: string; idempotencyKey: string }) =>
  api<BusinessOrder>(`/businesses/${businessId}/pos/orders`, 'POST', { ...sale, paymentMethod: 'CASH' });
