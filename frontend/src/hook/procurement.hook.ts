'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import * as procurementApi from '@/api/procurement.api';
import { usePortalBusiness } from '@/components/portal/PortalAccess';
import { stockKeys } from '@/hook/inventory.hook';
import { usePortalMutation } from '@/hook/portal-mutation.hook';
import { businessKeys } from '@/libs/query-keys';
import type { NewSupplierInput, PurchaseOrderInput, SupplierInput } from '@/schemas/procurement.schema';
import type { ReceivedItem } from '@/schemas/receiving.schema';
import type { GoodsReceiptFilters, PurchaseOrderFilters } from '@/types/procurement.type';
import { allPages } from '@/utils/pages';

const PAGE_SIZE = 20;

/** Every supplier. Only Admins may read them. */
export function useSuppliers() {
  const { id } = usePortalBusiness();
  return useQuery({ queryKey: businessKeys.supplierList(id), queryFn: () => allPages((paging) => procurementApi.getSuppliers(id, paging)) });
}

export function useSupplier(supplierId: string) {
  const { id } = usePortalBusiness();
  return useQuery({ queryKey: businessKeys.supplier(id, supplierId), queryFn: () => procurementApi.getSupplier(id, supplierId) });
}

export function usePurchaseOrders(wanted: Omit<PurchaseOrderFilters, 'limit'>) {
  const { id } = usePortalBusiness();
  const filters = { ...wanted, limit: PAGE_SIZE };
  return useQuery({
    queryKey: businessKeys.purchaseOrderList(id, filters),
    queryFn: () => procurementApi.getPurchaseOrders(id, filters),
    placeholderData: keepPreviousData,
  });
}

export function usePurchaseOrder(orderId: string) {
  const { id } = usePortalBusiness();
  return useQuery({ queryKey: businessKeys.purchaseOrder(id, orderId), queryFn: () => procurementApi.getPurchaseOrder(id, orderId) });
}

export function useGoodsReceipts(wanted: Omit<GoodsReceiptFilters, 'limit'>) {
  const { id } = usePortalBusiness();
  const filters = { ...wanted, limit: PAGE_SIZE };
  return useQuery({
    queryKey: businessKeys.goodsReceiptList(id, filters),
    queryFn: () => procurementApi.getGoodsReceipts(id, filters),
    placeholderData: keepPreviousData,
  });
}

export function useGoodsReceipt(receiptId: string) {
  const { id } = usePortalBusiness();
  return useQuery({ queryKey: businessKeys.goodsReceipt(id, receiptId), queryFn: () => procurementApi.getGoodsReceipt(id, receiptId) });
}

/** Purchase orders show the name of their supplier. */
const useSupplierMutation = <Variables, Result>(mutationFn: (businessId: string, variables: Variables) => Promise<Result>, success: string) =>
  usePortalMutation(mutationFn, () => success, (businessId) => [businessKeys.suppliers(businessId), businessKeys.purchaseOrders(businessId)]);

export const useCreateSupplier = () =>
  useSupplierMutation((businessId, values: NewSupplierInput) => procurementApi.createSupplier(businessId, values), 'Supplier created.');

export const useUpdateSupplier = (supplierId: string) =>
  useSupplierMutation((businessId, values: SupplierInput) => procurementApi.updateSupplier(businessId, supplierId, values), 'Supplier saved.');

export const useDeactivateSupplier = () =>
  useSupplierMutation((businessId, supplierId: string) => procurementApi.deactivateSupplier(businessId, supplierId), 'Supplier deactivated.');

const useOrderMutation = <Variables,>(mutationFn: (businessId: string, variables: Variables) => Promise<unknown>, success: string) =>
  usePortalMutation(mutationFn, () => success, (businessId) => [businessKeys.purchaseOrders(businessId)]);

export const useCreatePurchaseOrder = () =>
  useOrderMutation((businessId, values: PurchaseOrderInput) => procurementApi.createPurchaseOrder(businessId, values), 'Purchase order saved as a draft.');

export const useUpdatePurchaseOrder = (orderId: string) =>
  useOrderMutation((businessId, values: PurchaseOrderInput) => procurementApi.updatePurchaseOrder(businessId, orderId, values), 'Purchase order saved.');

export const useApprovePurchaseOrder = () =>
  useOrderMutation((businessId, orderId: string) => procurementApi.approvePurchaseOrder(businessId, orderId), 'Purchase order approved.');

export const useCancelPurchaseOrder = () =>
  useOrderMutation((businessId, orderId: string) => procurementApi.cancelPurchaseOrder(businessId, orderId), 'Purchase order cancelled.');

const receiptKeys = (businessId: string) => [businessKeys.goodsReceipts(businessId), businessKeys.purchaseOrders(businessId)];

export const useStartGoodsReceipt = () =>
  usePortalMutation((businessId, orderId: string) => procurementApi.startGoodsReceipt(businessId, orderId), () => 'Goods receipt started.', receiptKeys);

export const useSubmitGoodsReceipt = (receiptId: string) =>
  usePortalMutation(
    (businessId, items: ReceivedItem[]) => procurementApi.submitGoodsReceipt(businessId, receiptId, items),
    () => 'Goods receipt submitted for approval.',
    receiptKeys,
  );

export const useApproveGoodsReceipt = () =>
  usePortalMutation(
    (businessId, receiptId: string) => procurementApi.approveGoodsReceipt(businessId, receiptId),
    () => 'Goods receipt approved and inventory updated.',
    (businessId) => [...receiptKeys(businessId), ...stockKeys(businessId)],
  );

export const useReportReceiptIssue = () =>
  usePortalMutation(
    (businessId, { id, reason }: { id: string; reason: string }) => procurementApi.reportReceiptIssue(businessId, id, reason),
    () => 'Goods receipt discrepancy recorded.',
    receiptKeys,
  );
