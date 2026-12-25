import { createHmac, timingSafeEqual } from 'node:crypto';
import status from 'http-status';
import z from 'zod';
import config from '../../config';
import AppError from '../../utils/appError';

/*
 * Online payments use Stripe Checkout (test mode for the MVP). The "mock" provider sends
 * events in the same format with its own secret, so the flow can be tried without an account.
 * It is off in production.
 */

export type ProviderName = 'stripe' | 'mock';
export const CURRENCY = 'bdt';
const TOLERANCE_SECONDS = 300;

const { payment } = config;
const stripeReady = !!payment.stripe_secret_key && !!payment.stripe_webhook_secret;

export function activeProvider(): ProviderName {
  if (stripeReady) return 'stripe';
  if (payment.mock_secret) return 'mock';
  throw new AppError(status.SERVICE_UNAVAILABLE, 'Online payment is not set up');
}

const secretOf = (provider: ProviderName) =>
  provider === 'stripe' ? payment.stripe_webhook_secret : payment.mock_secret;

const isProvider = (name: unknown): name is ProviderName => name === 'stripe' || name === 'mock';

/** Stripe amounts are in the smallest unit (poisha). */
export const toMinor = (amount: { mul: (n: number) => { toNumber: () => number } }) =>
  Math.round(amount.mul(100).toNumber());

export async function createSession(
  provider: ProviderName,
  input: { paymentId: string; orderId: string; orderNumber: string; amountMinor: number },
): Promise<{ reference: string; url: string | null }> {
  if (provider === 'mock') return { reference: `mock_${input.paymentId}`, url: null };
  const back = `${config.frontend_url}/dashboard/user/orders?order=${input.orderId}`;
  const response = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${payment.stripe_secret_key}`,
      // Asking twice for the same payment returns the same session, so nobody pays twice.
      'Idempotency-Key': `payment-${input.paymentId}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      mode: 'payment',
      client_reference_id: input.paymentId,
      success_url: `${back}&payment=done`,
      cancel_url: `${back}&payment=cancelled`,
      'line_items[0][quantity]': '1',
      'line_items[0][price_data][currency]': CURRENCY,
      'line_items[0][price_data][unit_amount]': String(input.amountMinor),
      'line_items[0][price_data][product_data][name]': `Order ${input.orderNumber}`,
    }),
    signal: AbortSignal.timeout(15_000),
  }).catch((error: Error) => {
    console.error('Payment provider unreachable:', error.message);
    return null;
  });
  if (!response?.ok) {
    if (response) console.error('Payment provider error:', response.status, await response.text());
    throw new AppError(status.BAD_GATEWAY, 'The payment provider did not respond. Try again');
  }
  const session = z.object({ id: z.string(), url: z.string() }).parse(await response.json());
  return { reference: session.id, url: session.url };
}

/** Signature header in Stripe's format: `t=<unix seconds>,v1=<hex HMAC of "t.body">`. */
export function sign(body: string | Buffer, secret: string, at = Math.floor(Date.now() / 1000)) {
  const digest = createHmac('sha256', secret).update(`${at}.`).update(body).digest('hex');
  return `t=${at},v1=${digest}`;
}

function isSigned(body: Buffer, header: string, secret: string) {
  const parts = header.split(',').map((p) => p.trim().split('=') as [string, string?]);
  const at = Number(parts.find(([k]) => k === 't')?.[1]);
  if (!Number.isInteger(at) || Math.abs(Date.now() / 1000 - at) > TOLERANCE_SECONDS) return false;
  const expected = Buffer.from(sign(body, secret, at).split('v1=')[1] ?? '', 'hex');
  return parts.some(([k, value]) => {
    const given = Buffer.from(k === 'v1' ? (value ?? '') : '', 'hex');
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}

const eventSchema = z.object({
  id: z.string().min(1).max(200),
  type: z.string().min(1).max(200),
  data: z.object({ object: z.looseObject({ id: z.string() }) }),
});
const sessionSchema = z.object({
  id: z.string(),
  client_reference_id: z.uuid(),
  payment_status: z.string(),
  amount_total: z.number().int(),
  currency: z.string(),
});

export interface IGatewayEvent {
  provider: ProviderName;
  eventId: string;
  eventType: string;
  outcome: 'PAID' | 'FAILED';
  paymentId: string;
  reference: string;
  amountMinor: number;
  currency: string;
}

/** Checks the signature over the raw body. Returns null for events we do not use. */
export function readWebhook(name: unknown, body: unknown, signature: string | undefined) {
  const secret = isProvider(name) ? secretOf(name) : undefined;
  if (!isProvider(name) || !secret) throw new AppError(status.NOT_FOUND, 'Unknown provider');
  if (!Buffer.isBuffer(body) || !signature || !isSigned(body, signature, secret)) {
    throw new AppError(status.BAD_REQUEST, 'Invalid signature');
  }
  const event = eventSchema.parse(JSON.parse(body.toString('utf8')));
  const session = sessionSchema.safeParse(event.data.object);
  if (!event.type.startsWith('checkout.session.') || !session.success) return null;
  const { data } = session;
  const paid =
    event.type === 'checkout.session.async_payment_succeeded' ||
    (event.type === 'checkout.session.completed' && data.payment_status === 'paid');
  const failed = ['checkout.session.expired', 'checkout.session.async_payment_failed'];
  if (!paid && !failed.includes(event.type)) return null;
  return {
    provider: name,
    eventId: `${name}:${event.id}`,
    eventType: event.type,
    outcome: paid ? 'PAID' : 'FAILED',
    paymentId: data.client_reference_id,
    reference: data.id,
    amountMinor: data.amount_total,
    currency: data.currency,
  } satisfies IGatewayEvent;
}
