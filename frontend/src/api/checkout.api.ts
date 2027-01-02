import { api } from '@/libs/api';
import type { CheckoutItem, CheckoutQuote, CheckoutRequest, PlacedOrder } from '@/types/checkout.type';
import type { StoreBranch } from '@/types/storefront.type';

export const getQuote = (request: CheckoutRequest) => api<CheckoutQuote>('/checkout/quote', 'POST', request);

/** The server creates one order for each key, so sending a key again returns the order it already made. */
export const placeOrder = (request: CheckoutRequest, branchId: string, key: string) =>
  api<PlacedOrder>('/checkout', 'POST', { ...request, branchId }, { 'Idempotency-Key': key });

/** The branches that have every item. */
export const getPickupBranches = (storeSlug: string, items: CheckoutItem[]) =>
  api<StoreBranch[]>(`/storefront/${storeSlug}/pickup-branches`, 'POST', { items });
