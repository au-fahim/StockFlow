import { api, apiPage } from '@/libs/api';
import type { BranchSummary, BusinessSummary, InventoryReport, InventoryReportFilters, OrdersReport, PaymentsReport, ProductsReport, ProductsReportFilters, ReportFilters, SalesReport } from '@/types/report.type';
import { toQuery } from '@/utils/query';

const reports = (businessId: string) => `/businesses/${businessId}/reports`;

/** For Admins only. Both summaries cover the last 30 days. */
export const getBusinessSummary = (businessId: string) => api<BusinessSummary>(`${reports(businessId)}/business-summary`);

export const getBranchSummary = (businessId: string, branchId?: string) => api<BranchSummary>(`${reports(businessId)}/branch-summary?${toQuery({ branchId })}`);

export const getSalesReport = (businessId: string, filters: ReportFilters) => api<SalesReport>(`${reports(businessId)}/sales?${toQuery(filters)}`);

/** Stock as it is now, so it has no dates. */
export const getInventoryReport = async (businessId: string, filters: InventoryReportFilters) => {
  const { items, pagination: { page, limit, total, pages } } = await api<InventoryReport>(`${reports(businessId)}/inventory?${toQuery(filters)}`);
  return { data: items, meta: { page, limit, dataCount: total, totalPages: pages } };
};

export const getOrdersReport = (businessId: string, filters: ReportFilters) => api<OrdersReport>(`${reports(businessId)}/orders?${toQuery(filters)}`);

export const getPaymentsReport = (businessId: string, filters: ReportFilters) => api<PaymentsReport>(`${reports(businessId)}/payments?${toQuery(filters)}`);

/** Best sellers first. */
export const getProductsReport = (businessId: string, filters: ProductsReportFilters) => apiPage<ProductsReport>(`${reports(businessId)}/products?${toQuery(filters)}`);
