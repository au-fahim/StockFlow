import type { BusinessOrder } from '@/types/business-order.type';
import type { Branch } from '@/types/business.type';
import type { OrderStatus } from '@/types/order.type';
import type { Payment } from '@/types/payment.type';

type BranchName = Pick<Branch, 'id' | 'name' | 'code'>;

/** Calendar days as the server counts them. It uses the last 30 days for a side that is not set. */
export interface ReportPeriod {
  from?: string;
  to?: string;
}

export interface ReportFilters extends ReportPeriod {
  branchId?: string;
}

export interface ProductsReportFilters extends ReportFilters {
  page: number;
  limit: number;
}

export interface InventoryReportFilters {
  page: number;
  limit: number;
  branchId?: string;
}

export interface BusinessSummary {
  activeBranches: number;
  orders: number;
  completedOrders: number;
  onlineOrders: number;
  posOrders: number;
  grossSales: string;
  capturedPayments: string;
  capturedPaymentCount: number;
}

export interface BranchSummary {
  items: (BranchName & {
    orders: number;
    grossSales: string;
    lowStockVariants: number;
    ordersByStatus: Partial<Record<OrderStatus, number>>;
  })[];
}

export interface SalesReport {
  completedOrders: number;
  grossSales: string;
  averageOrderValue: string;
  byBranchAndSource: { branch?: BranchName; source: BusinessOrder['source']; orders: number; grossSales: string }[];
}

export interface InventoryReport {
  items: {
    branch: BranchName;
    product: { id: string; name: string; sku: string };
    variant: { id: string; name: string };
    quantityAvailable: number;
    lowStockThreshold: number | null;
    lowStock: boolean;
  }[];
  pagination: { page: number; limit: number; total: number; pages: number };
  summary: { trackedVariants: number; lowStockVariants: number };
}

export interface OrdersReport {
  totalOrders: number;
  byStatus: Partial<Record<OrderStatus, number>>;
}

export interface PaymentsReport {
  items: (Pick<Payment, 'method' | 'status' | 'amount'> & { count: number })[];
}

export interface ProductsReport {
  items: { id: string; name: string; sku: string; category: { id: string; name: string }; unitsSold: number; revenue: string }[];
}
