import type { BranchStatus } from '@/types/business.type';
import type { CheckoutItem, CheckoutRequest } from '@/types/checkout.type';
import type { MemberFilters } from '@/types/member.type';
import type { ProductFilters } from '@/types/storefront.type';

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
  mine: () => [...orderKeys.all, 'mine'] as const,
  payments: (orderId: string) => [...orderKeys.all, orderId, 'payments'] as const,
};

/** Apart from the orders, so reloading those never asks the payment provider again. */
export const paymentKeys = {
  all: ['payments'] as const,
  result: (orderId: string, outcome: string | null) => [...paymentKeys.all, orderId, outcome] as const,
};

export const returnKeys = {
  all: ['returns'] as const,
  mine: () => [...returnKeys.all, 'mine'] as const,
};

export const notificationKeys = {
  all: ['notifications'] as const,
  unreadCount: () => [...notificationKeys.all, 'unread-count'] as const,
  lists: () => [...notificationKeys.all, 'list'] as const,
  list: (page: number) => [...notificationKeys.lists(), { page }] as const,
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
};
