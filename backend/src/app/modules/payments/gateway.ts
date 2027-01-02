import status from 'http-status';
import config from '../../config';
import AppError from '../../utils/appError';

export const PROVIDERS = ['stripe', 'sslcommerz'] as const;
export type TProvider = (typeof PROVIDERS)[number];
export const CURRENCY = 'BDT';

/** What a gateway says about one payment attempt. Amounts are in poisha. */
export type TGatewayResult =
  | { outcome: 'PAID'; reference: string; chargeId: string; amountMinor: number; currency: string; risky?: boolean }
  | { outcome: 'FAILED' }
  | { outcome: 'PENDING' };

export type TRefundResult = { outcome: 'COMPLETED' | 'PROCESSING' | 'FAILED'; refundId: string | null };

export const enabledProviders = (): TProvider[] => [
  ...(config.stripe.secretKey ? ['stripe' as const] : []),
  ...(config.sslcommerz.storeId ? ['sslcommerz' as const] : []),
];

export const toMinor = (amount: { toFixed(digits: number): string }) => Math.round(Number(amount.toFixed(2)) * 100);

export const unavailable = () => new AppError(status.BAD_GATEWAY, 'The payment service did not answer. Please try again');

/** The service answered but refused, for example because of wrong store details. Trying again does not help. */
export const refused = () => new AppError(status.BAD_GATEWAY, 'This way to pay is not working right now. Please choose another one or contact the store');

/** Never put the URL in a log: SSLCOMMERZ expects the store password in it. */
export const callGateway = async (name: string, url: string, init: RequestInit = {}) => {
  try {
    const response = await fetch(url, { ...init, signal: AbortSignal.timeout(15_000) });
    return { ok: response.ok, status: response.status, body: (await response.json()) as unknown };
  } catch (error) {
    console.error(`${name} could not be reached:`, error instanceof Error ? error.name : 'unknown error');
    throw unavailable();
  }
};
