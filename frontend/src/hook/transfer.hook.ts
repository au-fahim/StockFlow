'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import * as transferApi from '@/api/transfer.api';
import { usePortalBusiness } from '@/components/portal/PortalAccess';
import { stockKeys } from '@/hook/inventory.hook';
import { usePortalMutation } from '@/hook/portal-mutation.hook';
import { businessKeys } from '@/libs/query-keys';
import type { ReceivedItem } from '@/schemas/receiving.schema';
import type { TransferInput } from '@/schemas/transfer.schema';
import type { StockTransfer, TransferFilters } from '@/types/transfer.type';

const PAGE_SIZE = 20;

export function useTransfers(wanted: Omit<TransferFilters, 'limit'>) {
  const { id } = usePortalBusiness();
  const filters = { ...wanted, limit: PAGE_SIZE };
  return useQuery({
    queryKey: businessKeys.transferList(id, filters),
    queryFn: () => transferApi.getTransfers(id, filters),
    placeholderData: keepPreviousData,
  });
}

export function useTransfer(transferId: string) {
  const { id } = usePortalBusiness();
  return useQuery({ queryKey: businessKeys.transfer(id, transferId), queryFn: () => transferApi.getTransfer(id, transferId) });
}

const useTransferMutation = <Variables = void>(mutationFn: (businessId: string, variables: Variables) => Promise<unknown>, success: string) =>
  usePortalMutation(mutationFn, () => success, (businessId) => [businessKeys.transfers(businessId), ...stockKeys(businessId)]);

export const useRequestTransfer = () =>
  useTransferMutation(
    (businessId, values: TransferInput) => transferApi.requestTransfer(businessId, values),
    'Stock transfer request submitted. It must be approved by an Admin or Manager with source branch access.',
  );

export const useApproveTransfer = (transferId: string) =>
  useTransferMutation((businessId) => transferApi.approveTransfer(businessId, transferId), 'Transfer approved.');

export const useRejectTransfer = (transferId: string) =>
  useTransferMutation((businessId, reason: string) => transferApi.rejectTransfer(businessId, transferId, reason), 'Transfer rejected.');

export const useCancelTransfer = (transferId: string) =>
  useTransferMutation((businessId) => transferApi.cancelTransfer(businessId, transferId), 'Transfer cancelled.');

/** The approved units that have not left the source branch yet. */
export const unsentItems = ({ items }: StockTransfer) =>
  items.flatMap(({ id, approvedQty, dispatchedQty }) => (approvedQty !== null && approvedQty > dispatchedQty ? [{ itemId: id, dispatchedQty: approvedQty - dispatchedQty }] : []));

export const useDispatchTransfer = (transfer: StockTransfer) =>
  useTransferMutation((businessId) => transferApi.dispatchTransfer(businessId, transfer.id, unsentItems(transfer)), 'Transfer dispatched.');

export const useReceiveTransfer = (transferId: string) =>
  useTransferMutation((businessId, items: ReceivedItem[]) => transferApi.receiveTransfer(businessId, transferId, items), 'Received stock recorded.');

export const useReportTransferIssue = (transferId: string) =>
  useTransferMutation((businessId, reason: string) => transferApi.reportTransferIssue(businessId, transferId, reason), 'Transfer issue reported.');
