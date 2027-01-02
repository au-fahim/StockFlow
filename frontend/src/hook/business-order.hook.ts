'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import * as businessOrderApi from '@/api/business-order.api';
import { getOrderPayments } from '@/api/order.api';
import * as paymentApi from '@/api/payment.api';
import { requestRefund } from '@/api/refund.api';
import { usePortalBusiness } from '@/components/portal/PortalAccess';
import { stockKeys } from '@/hook/inventory.hook';
import { usePortalMutation } from '@/hook/portal-mutation.hook';
import { businessKeys } from '@/libs/query-keys';
import type { ReconcileInput, RefundRequestInput } from '@/schemas/payment.schema';
import type { BusinessOrder, BusinessOrderFilters, OrderMove } from '@/types/business-order.type';

const PAGE_SIZE = 20;

/** Customers place and cancel orders at any time, so the list is loaded again each time it is shown. */
export function useBusinessOrders(wanted: Omit<BusinessOrderFilters, 'limit'>) {
  const { id } = usePortalBusiness();
  const filters = { ...wanted, limit: PAGE_SIZE };
  return useQuery({
    queryKey: businessKeys.orderList(id, filters),
    queryFn: () => businessOrderApi.getBusinessOrders(id, filters),
    placeholderData: keepPreviousData,
    staleTime: 0,
  });
}

export function useBusinessOrder(orderId: string) {
  const { id } = usePortalBusiness();
  return useQuery({ queryKey: businessKeys.order(id, orderId), queryFn: () => businessOrderApi.getBusinessOrder(id, orderId), staleTime: 0 });
}

export function useBusinessOrderPayments(orderId: string) {
  const { id } = usePortalBusiness();
  return useQuery({ queryKey: businessKeys.orderPayments(id, orderId), queryFn: () => getOrderPayments(orderId), staleTime: 0 });
}

export function useReceipt(orderId: string) {
  const { id } = usePortalBusiness();
  return useQuery({ queryKey: businessKeys.orderReceipt(id, orderId), queryFn: () => businessOrderApi.getReceipt(id, orderId), staleTime: 0 });
}

/** Rejecting or cancelling a paid order also opens a refund and frees its stock. */
export const useMoveOrder = ({ id, orderNumber }: BusinessOrder) =>
  usePortalMutation(
    (businessId, move: OrderMove) => businessOrderApi.moveOrder(businessId, id, move),
    () => `Order ${orderNumber} updated.`,
    (businessId) => [businessKeys.orders(businessId), businessKeys.refunds(businessId), ...stockKeys(businessId)],
  );

const usePaymentMutation = <Variables = void>(mutationFn: (variables: Variables) => Promise<unknown>, success: string) =>
  usePortalMutation(
    (_businessId, variables: Variables) => mutationFn(variables),
    () => success,
    (businessId) => [businessKeys.orders(businessId), businessKeys.refunds(businessId)],
  );

export const useRecordCash = (paymentId: string) => usePaymentMutation(() => paymentApi.recordCash(paymentId), 'Cash payment recorded.');

export const useVerifyPayment = (paymentId: string) => usePaymentMutation(() => paymentApi.verifyPayment(paymentId), 'Payment verified.');

export const useReconcilePayment = (paymentId: string) =>
  usePaymentMutation((result: ReconcileInput) => paymentApi.reconcilePayment(paymentId, result), 'Payment reconciled.');

export const useRequestRefund = (paymentId: string) =>
  usePaymentMutation((request: RefundRequestInput) => requestRefund({ ...request, paymentId }), 'Refund requested. Approve it from the Returns page.');
