import type { CheckoutRequest } from '@/types/checkout.type';

type SavedKey = { fingerprint: string; key: string; at: number };
const STORAGE_KEY = 'stockflow-checkout-attempt';
const LIFETIME_MS = 30 * 60_000;

/** A retry of the same order must reuse its key, or the customer could be given two orders. */
export const savedOrderKey = (request: CheckoutRequest) => {
  const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null') as SavedKey | null;
  return saved?.fingerprint === JSON.stringify(request) && Date.now() - saved.at < LIFETIME_MS ? saved.key : null;
};

export const newOrderKey = (request: CheckoutRequest) => {
  const key = crypto.randomUUID();
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ fingerprint: JSON.stringify(request), key, at: Date.now() } satisfies SavedKey));
  return key;
};

export const forgetOrderKey = () => sessionStorage.removeItem(STORAGE_KEY);
