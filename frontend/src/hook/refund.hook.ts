'use client';

import { useQuery } from '@tanstack/react-query';
import * as refundApi from '@/api/refund.api';
import { usePortalBusiness } from '@/components/portal/PortalAccess';
import { usePortalMutation } from '@/hook/portal-mutation.hook';
import { businessKeys } from '@/libs/query-keys';
import type { RefundStatus } from '@/types/payment.type';

/** The refunds of the open business. The server sends those of every business where the person is an Admin. */
export function useRefunds() {
  const { id } = usePortalBusiness();
  return useQuery({
    queryKey: businessKeys.refunds(id),
    queryFn: refundApi.getRefunds,
    select: (refunds) => refunds.filter(({ businessId }) => businessId === id),
    staleTime: 0,
  });
}

const useRefundMutation = <Variables = void>(mutationFn: (variables: Variables) => Promise<{ status: RefundStatus }>, success: (variables: Variables, status: RefundStatus) => string) =>
  usePortalMutation(
    (_businessId, variables: Variables) => mutationFn(variables),
    (variables, { status }) => success(variables, status),
    (businessId) => [businessKeys.refunds(businessId), businessKeys.orders(businessId)],
  );

export const useApproveRefund = (refundId: string) => useRefundMutation(() => refundApi.approveRefund(refundId), () => 'Refund approved.');

export const useRejectRefund = (refundId: string) => useRefundMutation(() => refundApi.rejectRefund(refundId), () => 'Refund rejected.');

/** Sends an online refund, asks how far it is, or records one that was paid back by hand. */
export const useProcessRefund = (refundId: string) =>
  useRefundMutation(
    () => refundApi.processRefund(refundId),
    (_variables, status) => (status === 'PROCESSING' ? 'Refund sent. The payment service is still working on it.' : 'Refund completed.'),
  );

export const useResolveRefund = (refundId: string) =>
  useRefundMutation((sent: boolean) => refundApi.resolveRefund(refundId, sent), (sent) => (sent ? 'Refund completed.' : 'You can send this refund again.'));
