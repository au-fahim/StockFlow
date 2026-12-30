import { createHmac, timingSafeEqual } from 'node:crypto';
import status from 'http-status';
import { z } from 'zod';
import config from '../../config';
import AppError from '../../utils/appError';
import { callGateway, CURRENCY, type TGatewayResult, type TRefundResult, unavailable } from './gateway';

const API = 'https://api.stripe.com/v1';
const SIGNATURE_TOLERANCE_SECONDS = 300;
// Stripe allows 30 minutes at least; the extra minute covers clocks that differ.
const SESSION_SECONDS = 31 * 60;

const errorSchema = z.object({ error: z.object({ code: z.string().optional(), param: z.string().optional(), type: z.string().optional() }) });
const sessionSchema = z.object({
  id: z.string(),
  url: z.string().nullish(),
  status: z.string().nullish(),
  payment_status: z.string(),
  client_reference_id: z.string().nullish(),
  payment_intent: z.string().nullish(),
  amount_total: z.number().int().nullish(),
  currency: z.string().nullish(),
});
const refundSchema = z.object({ id: z.string(), status: z.string().nullish(), metadata: z.record(z.string(), z.string()).nullish() });
const cardSchema = z.object({
  id: z.string(),
  customer: z.string().nullish(),
  card: z.object({ brand: z.string(), last4: z.string(), exp_month: z.number(), exp_year: z.number() }),
});

class StripeError extends Error {
  constructor(readonly status: number, readonly code: string, readonly param: string) {
    super(`Stripe refused the request: ${code || 'unknown'}`);
  }
}

const call = async (method: 'GET' | 'POST', path: string, params: Record<string, string> = {}, idempotencyKey?: string) => {
  const query = new URLSearchParams(params);
  const { ok, status: httpStatus, body } = await callGateway('Stripe', `${API}${path}${method === 'GET' && query.size ? `?${query}` : ''}`, {
    method,
    headers: {
      Authorization: `Bearer ${config.stripe.secretKey}`,
      ...(method === 'POST' ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    ...(method === 'POST' ? { body: query } : {}),
  });
  if (ok) return body;
  const problem = errorSchema.safeParse(body).data?.error;
  console.error('Stripe refused a request:', problem?.type, problem?.code, problem?.param);
  throw new StripeError(httpStatus, problem?.code ?? '', problem?.param ?? '');
};

const readSession = (value: unknown): TGatewayResult => {
  const session = sessionSchema.parse(value);
  if (session.payment_status === 'paid' && session.payment_intent) {
    return { outcome: 'PAID', reference: session.id, chargeId: session.payment_intent, amountMinor: session.amount_total ?? 0, currency: session.currency ?? '' };
  }
  return { outcome: session.status === 'expired' ? 'FAILED' : 'PENDING' };
};

const createCustomer = async (input: { name: string; email: string }) =>
  z.object({ id: z.string() }).parse(await call('POST', '/customers', input)).id;

interface ISessionInput {
  paymentId: string;
  orderNumber: string;
  amountMinor: number;
  customer: { id: string | null; name: string; email: string; save: (id: string) => Promise<unknown> };
  successUrl: string;
  cancelUrl: string;
}

const createSession = async (input: ISessionInput) => {
  const newCustomer = async () => {
    const id = await createCustomer({ name: input.customer.name, email: input.customer.email });
    await input.customer.save(id);
    return id;
  };
  const open = (customer: string) =>
    call('POST', '/checkout/sessions', {
      mode: 'payment',
      customer,
      client_reference_id: input.paymentId,
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
      expires_at: String(Math.floor(Date.now() / 1000) + SESSION_SECONDS),
      'line_items[0][quantity]': '1',
      'line_items[0][price_data][currency]': CURRENCY.toLowerCase(),
      'line_items[0][price_data][unit_amount]': String(input.amountMinor),
      'line_items[0][price_data][product_data][name]': `Order ${input.orderNumber}`,
      // Stripe shows a "save my card" box, and offers the saved card next time.
      'saved_payment_method_options[payment_method_save]': 'enabled',
    }, `payment-${input.paymentId}-${customer}`);
  try {
    const known = input.customer.id;
    const session = sessionSchema.parse(
      await open(known ?? (await newCustomer())).catch(async (error: unknown) => {
        // The saved customer can belong to an earlier Stripe account.
        if (known && error instanceof StripeError && error.code === 'resource_missing' && error.param === 'customer') return open(await newCustomer());
        throw error;
      }),
    );
    if (!session.url) throw unavailable();
    return { reference: session.id, url: session.url };
  } catch (error) {
    if (error instanceof StripeError) {
      throw error.code === 'amount_too_small'
        ? new AppError(status.BAD_REQUEST, 'This order is too small to pay by card. Choose another way to pay')
        : unavailable();
    }
    throw error;
  }
};

const check = async (reference: string): Promise<TGatewayResult> => {
  try {
    return readSession(await call('GET', `/checkout/sessions/${encodeURIComponent(reference)}`));
  } catch (error) {
    if (!(error instanceof StripeError)) throw error;
    if (error.code === 'resource_missing') return { outcome: 'FAILED' };
    throw unavailable();
  }
};

/** Closes an unused payment page, so an old tab cannot pay a second time. */
const closeSession = async (reference: string) => {
  await call('POST', `/checkout/sessions/${encodeURIComponent(reference)}/expire`).catch(() => undefined);
};

const readRefund = (value: unknown): TRefundResult => {
  const refund = refundSchema.parse(value);
  const outcome = refund.status === 'succeeded' ? 'COMPLETED' : ['failed', 'canceled'].includes(refund.status ?? '') ? 'FAILED' : 'PROCESSING';
  return { outcome, refundId: refund.id };
};

/** `repeated` means that the answer to this same attempt was lost, so Stripe may already have the refund. */
const refund = async (input: { id: string; attempt: number; chargeId: string; amountMinor: number }, repeated = false): Promise<TRefundResult> => {
  const attempt = String(input.attempt);
  try {
    if (repeated) {
      const { data } = z.object({ data: z.array(refundSchema) }).parse(await call('GET', '/refunds', { payment_intent: input.chargeId, limit: '100' }));
      const made = data.find(({ metadata }) => metadata?.refund_id === input.id && metadata.attempt === attempt);
      if (made) return readRefund(made);
    }
    return readRefund(await call('POST', '/refunds', {
      payment_intent: input.chargeId,
      amount: String(input.amountMinor),
      'metadata[refund_id]': input.id,
      'metadata[attempt]': attempt,
    }, `refund-${input.id}-${attempt}`));
  } catch (error) {
    if (!(error instanceof StripeError)) throw error;
    // These answers do not say whether the refund was made.
    if ([409, 429].includes(error.status) || error.status >= 500) throw unavailable();
    return { outcome: 'FAILED', refundId: null };
  }
};

const checkRefund = async (refundId: string) => {
  try {
    return readRefund(await call('GET', `/refunds/${encodeURIComponent(refundId)}`));
  } catch (error) {
    if (error instanceof StripeError) throw unavailable();
    throw error;
  }
};

const listCards = async (customerId: string) => {
  const { data } = z.object({ data: z.array(cardSchema) }).parse(await call('GET', `/customers/${encodeURIComponent(customerId)}/payment_methods`, { type: 'card', limit: '20' }));
  return data.map(({ id, card }) => ({ id, brand: card.brand, last4: card.last4, expMonth: card.exp_month, expYear: card.exp_year }));
};

const removeCard = async (customerId: string, cardId: string) => {
  const missing = new AppError(status.NOT_FOUND, 'Saved card not found');
  try {
    const card = cardSchema.parse(await call('GET', `/payment_methods/${encodeURIComponent(cardId)}`));
    if (card.customer !== customerId) throw missing;
    await call('POST', `/payment_methods/${encodeURIComponent(cardId)}/detach`);
  } catch (error) {
    if (error instanceof StripeError) throw missing;
    throw error;
  }
};

const isSigned = (body: Buffer, header: string) => {
  const parts = header.split(',').map((part) => part.trim().split('=', 2));
  const time = parts.find(([key]) => key === 't')?.[1] ?? '';
  if (!/^\d+$/.test(time) || Math.abs(Date.now() / 1000 - Number(time)) > SIGNATURE_TOLERANCE_SECONDS) return false;
  const expected = createHmac('sha256', config.stripe.webhookSecret).update(`${time}.`).update(body).digest();
  return parts.some(([key, value]) => {
    const given = Buffer.from(key === 'v1' ? (value ?? '') : '', 'hex');
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
};

/** Checks the signature over the untouched body. Returns null for events that are not about a checkout. */
const readWebhook = (body: unknown, signature: string | undefined) => {
  if (!config.stripe.webhookSecret) throw new AppError(status.NOT_FOUND, 'Not found');
  if (!Buffer.isBuffer(body) || !signature || !isSigned(body, signature)) throw new AppError(status.BAD_REQUEST, 'Invalid signature');
  const event = z.object({ type: z.string(), data: z.object({ object: z.unknown() }) }).parse(JSON.parse(body.toString('utf8')));
  if (!event.type.startsWith('checkout.session.')) return null;
  const session = sessionSchema.safeParse(event.data.object);
  const paymentId = z.uuid().safeParse(session.data?.client_reference_id);
  if (!session.success || !paymentId.success) return null;
  const result: TGatewayResult = event.type === 'checkout.session.async_payment_failed' ? { outcome: 'FAILED' } : readSession(session.data);
  return { paymentId: paymentId.data, result };
};

export const Stripe = { createSession, check, closeSession, refund, checkRefund, listCards, removeCard, readWebhook };
