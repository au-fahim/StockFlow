import type { Paging } from '@/libs/api';
import type { AuditFilters } from '@/types/audit.type';
import type { BusinessOrderFilters } from '@/types/business-order.type';
import type { BranchStatus } from '@/types/business.type';
import type { CheckoutItem, CheckoutRequest } from '@/types/checkout.type';
import type { AdjustmentFilters, LedgerFilters } from '@/types/inventory.type';
import type { DraftFilters } from '@/types/draft.type';
import type { MemberFilters } from '@/types/member.type';
import type { GoodsReceiptFilters, PurchaseOrderFilters } from '@/types/procurement.type';
import type { PosProductFilters } from '@/types/pos.type';
import type { ProductListFilters } from '@/types/product.type';
import type { InventoryReportFilters, ProductsReportFilters, ReportFilters } from '@/types/report.type';
import type { ProductFilters } from '@/types/storefront.type';
import type { TransferFilters } from '@/types/transfer.type';

export const authKeys = {
  all: ['auth'] as const,
  session: () => [...authKeys.all, 'session'] as const,
  signInOptions: () => [...authKeys.all, 'sign-in-options'] as const,
  devices: () => [...authKeys.all, 'devices'] as const,
};

export const customerKeys = {
  all: ['customer'] as const,
  profile: () => [...customerKeys.all, 'profile'] as const,
  addresses: () => [...customerKeys.all, 'addresses'] as const,
  cards: () => [...customerKeys.all, 'cards'] as const,
  wishlist: () => [...customerKeys.all, 'wishlist'] as const,
  review: (productId: string) => [...customerKeys.all, 'reviews', productId] as const,
};

/** Public shop data, the same for every visitor. It stays when somebody signs out. */
export const storefrontKeys = {
  all: ['storefront'] as const,
  detail: () => [...storefrontKeys.all, 'detail'] as const,
  categories: () => [...storefrontKeys.all, 'categories'] as const,
  payProviders: () => [...storefrontKeys.all, 'pay-providers'] as const,
  products: () => [...storefrontKeys.all, 'products'] as const,
  productList: (filters: ProductFilters) => [...storefrontKeys.products(), 'list', filters] as const,
  homeProducts: () => [...storefrontKeys.products(), 'home'] as const,
  product: (productSlug: string) => [...storefrontKeys.products(), 'detail', productSlug] as const,
  reviews: (productSlug: string) => [...storefrontKeys.product(productSlug), 'reviews'] as const,
  reviewPage: (productSlug: string, page: number) => [...storefrontKeys.reviews(productSlug), { page }] as const,
};

export const checkoutKeys = {
  all: ['checkout'] as const,
  quote: (request: CheckoutRequest | null) => [...checkoutKeys.all, 'quote', request] as const,
  pickupBranches: (items: CheckoutItem[]) => [...checkoutKeys.all, 'pickup-branches', items] as const,
};

export const orderKeys = {
  all: ['orders'] as const,
  list: (paging: Paging) => [...orderKeys.all, 'list', paging] as const,
  detail: (orderId: string) => [...orderKeys.all, orderId] as const,
  payments: (orderId: string) => [...orderKeys.detail(orderId), 'payments'] as const,
};

/** Apart from the orders, so reloading those never asks the payment provider again. */
export const paymentKeys = {
  all: ['payments'] as const,
  result: (orderId: string, outcome: string | null) => [...paymentKeys.all, orderId, outcome] as const,
};

export const returnKeys = {
  all: ['returns'] as const,
  mine: (paging: Paging) => [...returnKeys.all, 'mine', paging] as const,
};

export const notificationKeys = {
  all: ['notifications'] as const,
  unreadCount: () => [...notificationKeys.all, 'unread-count'] as const,
  lists: () => [...notificationKeys.all, 'list'] as const,
  list: (paging: Paging) => [...notificationKeys.lists(), paging] as const,
};

export const assistantKeys = {
  all: ['assistant'] as const,
  conversations: () => [...assistantKeys.all, 'conversations'] as const,
  conversationList: (paging: Paging) => [...assistantKeys.conversations(), paging] as const,
};

/** Everything of one business sits below its own key, so opening another portal page checks all of it again. */
export const businessKeys = {
  all: ['businesses'] as const,
  detail: (businessId: string | null) => [...businessKeys.all, businessId] as const,
  branches: (businessId: string | null) => [...businessKeys.detail(businessId), 'branches'] as const,
  branchList: (businessId: string | null, status: BranchStatus) => [...businessKeys.branches(businessId), 'list', { status }] as const,
  branch: (businessId: string, branchId: string) => [...businessKeys.branches(businessId), branchId] as const,
  /** People, with their assignments and suspensions. */
  members: (businessId: string) => [...businessKeys.detail(businessId), 'members'] as const,
  memberList: (businessId: string, filters: MemberFilters) => [...businessKeys.members(businessId), 'list', filters] as const,
  member: (businessId: string, memberId: string) => [...businessKeys.members(businessId), memberId] as const,
  memberAssignments: (businessId: string, memberId: string) => [...businessKeys.member(businessId, memberId), 'assignments'] as const,
  memberSuspensions: (businessId: string, memberId: string) => [...businessKeys.member(businessId, memberId), 'suspensions'] as const,
  branchTeam: (businessId: string, branchId: string) => [...businessKeys.members(businessId), 'branch', branchId] as const,
  deliveryPolicies: (businessId: string) => [...businessKeys.detail(businessId), 'delivery-policies'] as const,
  deliveryPolicyList: (businessId: string, branchId: string | null) => [...businessKeys.deliveryPolicies(businessId), { branchId }] as const,
  products: (businessId: string) => [...businessKeys.detail(businessId), 'products'] as const,
  allProducts: (businessId: string) => [...businessKeys.products(businessId), 'all'] as const,
  productList: (businessId: string, filters: ProductListFilters) => [...businessKeys.products(businessId), 'list', filters] as const,
  product: (businessId: string, productId: string) => [...businessKeys.products(businessId), productId] as const,
  productBranches: (businessId: string, productId: string) => [...businessKeys.product(businessId, productId), 'branches'] as const,
  categories: (businessId: string) => [...businessKeys.detail(businessId), 'categories'] as const,
  categoryList: (businessId: string, activeOnly: boolean) => [...businessKeys.categories(businessId), { activeOnly }] as const,
  drafts: (businessId: string) => [...businessKeys.detail(businessId), 'drafts'] as const,
  draftList: (businessId: string, filters: DraftFilters) => [...businessKeys.drafts(businessId), 'list', filters] as const,
  draft: (businessId: string, draftId: string) => [...businessKeys.drafts(businessId), draftId] as const,
  draftJob: (businessId: string, jobId: string | undefined) => [...businessKeys.drafts(businessId), 'job', jobId] as const,
  /** Quantities, movements and adjustment requests. */
  stock: (businessId: string) => [...businessKeys.detail(businessId), 'stock'] as const,
  branchStock: (businessId: string, branchId: string) => [...businessKeys.stock(businessId), 'branch', branchId] as const,
  stockBalance: (businessId: string, branchId: string, variantId: string) => [...businessKeys.branchStock(businessId, branchId), variantId] as const,
  stockLedger: (businessId: string, branchId: string, filters: LedgerFilters) => [...businessKeys.branchStock(businessId, branchId), 'ledger', filters] as const,
  variantAvailability: (businessId: string, variantId: string) => [...businessKeys.stock(businessId), 'availability', variantId] as const,
  posProducts: (businessId: string, branchId: string, filters: PosProductFilters) => [...businessKeys.branchStock(businessId, branchId), 'pos', filters] as const,
  adjustmentList: (businessId: string, filters: AdjustmentFilters) => [...businessKeys.stock(businessId), 'adjustments', filters] as const,
  transfers: (businessId: string) => [...businessKeys.detail(businessId), 'transfers'] as const,
  transferList: (businessId: string, filters: TransferFilters) => [...businessKeys.transfers(businessId), 'list', filters] as const,
  transfer: (businessId: string, transferId: string) => [...businessKeys.transfers(businessId), transferId] as const,
  suppliers: (businessId: string) => [...businessKeys.detail(businessId), 'suppliers'] as const,
  supplierList: (businessId: string) => [...businessKeys.suppliers(businessId), 'list'] as const,
  supplier: (businessId: string, supplierId: string) => [...businessKeys.suppliers(businessId), supplierId] as const,
  purchaseOrders: (businessId: string) => [...businessKeys.detail(businessId), 'purchase-orders'] as const,
  purchaseOrderList: (businessId: string, filters: PurchaseOrderFilters) => [...businessKeys.purchaseOrders(businessId), 'list', filters] as const,
  purchaseOrder: (businessId: string, orderId: string) => [...businessKeys.purchaseOrders(businessId), orderId] as const,
  goodsReceipts: (businessId: string) => [...businessKeys.detail(businessId), 'goods-receipts'] as const,
  goodsReceiptList: (businessId: string, filters: GoodsReceiptFilters) => [...businessKeys.goodsReceipts(businessId), 'list', filters] as const,
  goodsReceipt: (businessId: string, receiptId: string) => [...businessKeys.goodsReceipts(businessId), receiptId] as const,
  /** Orders with their payments and receipts, and the sales of today. */
  orders: (businessId: string) => [...businessKeys.detail(businessId), 'orders'] as const,
  orderList: (businessId: string, filters: BusinessOrderFilters) => [...businessKeys.orders(businessId), 'list', filters] as const,
  order: (businessId: string, orderId: string) => [...businessKeys.orders(businessId), orderId] as const,
  orderPayments: (businessId: string, orderId: string) => [...businessKeys.order(businessId, orderId), 'payments'] as const,
  orderReceipt: (businessId: string, orderId: string) => [...businessKeys.order(businessId, orderId), 'receipt'] as const,
  posSummary: (businessId: string, branchId: string) => [...businessKeys.orders(businessId), 'pos-summary', branchId] as const,
  returns: (businessId: string) => [...businessKeys.detail(businessId), 'returns'] as const,
  returnList: (businessId: string, paging: Paging) => [...businessKeys.returns(businessId), 'list', paging] as const,
  refunds: (businessId: string) => [...businessKeys.detail(businessId), 'refunds'] as const,
  refundList: (businessId: string, paging: Paging) => [...businessKeys.refunds(businessId), 'list', paging] as const,
  /** The summaries on the dashboard, and the reports. */
  report: (businessId: string, name: string, filters: ReportFilters | InventoryReportFilters | ProductsReportFilters) => [...businessKeys.detail(businessId), 'reports', name, filters] as const,
  auditLogs: (businessId: string) => [...businessKeys.detail(businessId), 'audit-logs'] as const,
  auditLogList: (businessId: string, filters: AuditFilters) => [...businessKeys.auditLogs(businessId), 'list', filters] as const,
  auditLog: (businessId: string, auditLogId: string) => [...businessKeys.auditLogs(businessId), auditLogId] as const,
};
