'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import * as reportApi from '@/api/report.api';
import { usePortalBusiness } from '@/components/portal/PortalAccess';
import { businessKeys } from '@/libs/query-keys';
import type { ReportFilters } from '@/types/report.type';

const PAGE_SIZE = 25;

/** Every sale changes the numbers, so a report is loaded again each time it is opened. */
function useReport<Report>(name: string, filters: ReportFilters, load: (businessId: string, filters: ReportFilters) => Promise<Report>) {
  const { id } = usePortalBusiness();
  return useQuery({ queryKey: businessKeys.report(id, name, filters), queryFn: () => load(id, filters), staleTime: 0 });
}

export const useBusinessSummary = () => useReport('business-summary', {}, reportApi.getBusinessSummary);

/** One branch, or every branch the person may see. */
export const useBranchSummary = (branchId?: string) => useReport('branch-summary', { branchId }, (businessId) => reportApi.getBranchSummary(businessId, branchId));

export const useSalesReport = (filters: ReportFilters) => useReport('sales', filters, reportApi.getSalesReport);

export const useOrdersReport = (filters: ReportFilters) => useReport('orders', filters, reportApi.getOrdersReport);

export const usePaymentsReport = (filters: ReportFilters) => useReport('payments', filters, reportApi.getPaymentsReport);

export function useProductsReport(period: ReportFilters, page: number) {
  const { id } = usePortalBusiness();
  const filters = { ...period, page, limit: PAGE_SIZE };
  return useQuery({
    queryKey: businessKeys.report(id, 'products', filters),
    queryFn: () => reportApi.getProductsReport(id, filters),
    placeholderData: keepPreviousData,
    staleTime: 0,
  });
}

export function useInventoryReport(page: number, branchId?: string) {
  const { id } = usePortalBusiness();
  const filters = { page, limit: PAGE_SIZE, branchId };
  return useQuery({
    queryKey: businessKeys.report(id, 'inventory', filters),
    queryFn: () => reportApi.getInventoryReport(id, filters),
    placeholderData: keepPreviousData,
    staleTime: 0,
  });
}
