import { createHmac } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/app/config', () => ({
  default: {
    stripe: { secretKey: 'sk_test_unit', webhookSecret: 'whsec_unit' },
    sslcommerz: { storeId: 'store', storePassword: 'password', live: false },
  },
}));

import { enabledProviders, toMinor } from '../src/app/modules/payments/gateway';
import { SslCommerz } from '../src/app/modules/payments/sslcommerz';
import { Stripe } from '../src/app/modules/payments/stripe';

const paymentId = '6f1f7a52-9a0a-4a3e-8f0e-0d4f5a2f9b11';
const fetchMock = vi.fn();
const answer = (body: unknown, status = 200) => fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const paidSession = { id: 'cs_1', payment_status: 'paid', status: 'complete', client_reference_id: paymentId, payment_intent: 'pi_1', amount_total: 195050, currency: 'bdt' };
const event = (type = 'checkout.session.completed', object: unknown = paidSession) => Buffer.from(JSON.stringify({ type, data: { object } }));
const sign = (body: Buffer, secret = 'whsec_unit', time = Math.floor(Date.now() / 1000)) =>
  `t=${time},v1=${createHmac('sha256', secret).update(`${time}.`).update(body).digest('hex')}`;

describe('amounts and providers', () => {
  it('converts taka to poisha without rounding errors', () => {
    expect(toMinor(1950.5)).toBe(195050);
    expect(toMinor(0.29)).toBe(29);
  });
  it('lists the providers that have keys', () => expect(enabledProviders()).toEqual(['stripe', 'sslcommerz']));
});

describe('Stripe webhook', () => {
  it('accepts a signed payment', () => {
    const body = event();
    expect(Stripe.readWebhook(body, sign(body))).toEqual({
      paymentId,
      result: { outcome: 'PAID', reference: 'cs_1', chargeId: 'pi_1', amountMinor: 195050, currency: 'bdt' },
    });
  });
  it('accepts a second signature while the secret is being replaced', () => {
    const body = event();
    const [time, signature] = sign(body).split(',');
    expect(Stripe.readWebhook(body, `${time},v1=${'0'.repeat(64)},${signature}`)).not.toBeNull();
  });
  it.each([
    ['missing', () => undefined],
    ['signed with another secret', (body: Buffer) => sign(body, 'whsec_other')],
    ['older than five minutes', (body: Buffer) => sign(body, 'whsec_unit', Math.floor(Date.now() / 1000) - 301)],
    ['malformed', () => 'v1=zz'],
  ])('refuses a signature that is %s', (_name, signature) => {
    const body = event();
    expect(() => Stripe.readWebhook(body, signature(body))).toThrow('Invalid signature');
  });
  it('refuses a changed body', () => {
    expect(() => Stripe.readWebhook(event('checkout.session.completed', { ...paidSession, amount_total: 1 }), sign(event()))).toThrow('Invalid signature');
  });
  it('reads expired, failed and unrelated events', () => {
    const expired = event('checkout.session.expired', { ...paidSession, payment_status: 'unpaid', status: 'expired' });
    const failed = event('checkout.session.async_payment_failed', { ...paidSession, payment_status: 'unpaid' });
    const other = event('customer.created', { id: 'cus_1' });
    expect(Stripe.readWebhook(expired, sign(expired))?.result).toEqual({ outcome: 'FAILED' });
    expect(Stripe.readWebhook(failed, sign(failed))?.result).toEqual({ outcome: 'FAILED' });
    expect(Stripe.readWebhook(other, sign(other))).toBeNull();
  });
});

describe('Stripe requests', () => {
  const input = () => ({ paymentId, orderNumber: 'WEB-1', amountMinor: 195050, customer: { id: 'cus_old' as string | null, name: 'A', email: 'a@example.com', save: vi.fn() }, successUrl: 'http://shop/ok', cancelUrl: 'http://shop/no' });
  it('replaces a saved customer that Stripe no longer knows', async () => {
    answer({ error: { code: 'resource_missing', param: 'customer' } }, 400);
    answer({ id: 'cus_new' });
    answer({ id: 'cs_2', url: 'https://checkout.stripe.com/x', payment_status: 'unpaid' });
    const session = input();
    await expect(Stripe.createSession(session)).resolves.toEqual({ reference: 'cs_2', url: 'https://checkout.stripe.com/x' });
    expect(session.customer.save).toHaveBeenCalledWith('cus_new');
  });
  it('explains an amount that is too small', async () => {
    answer({ error: { code: 'amount_too_small' } }, 400);
    await expect(Stripe.createSession(input())).rejects.toThrow('too small');
  });
  it('does not remove the card of another customer', async () => {
    answer({ id: 'pm_1', customer: 'cus_other', card: { brand: 'visa', last4: '4242', exp_month: 1, exp_year: 2030 } });
    await expect(Stripe.removeCard('cus_old', 'pm_1')).rejects.toThrow('Saved card not found');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it.each([409, 429, 500])('does not call a refund refused when Stripe answers %i', async (code) => {
    answer({ error: { type: 'x' } }, code);
    await expect(Stripe.refund({ id: 'r1', attempt: 1, chargeId: 'pi_1', amountMinor: 100 })).rejects.toThrow('did not answer');
  });
  it('finds a refund whose answer was lost instead of sending it again', async () => {
    answer({ data: [{ id: 're_0', status: 'failed', metadata: { refund_id: 'r1', attempt: '1' } }, { id: 're_1', status: 'succeeded', metadata: { refund_id: 'r1', attempt: '2' } }] });
    await expect(Stripe.refund({ id: 'r1', attempt: 2, chargeId: 'pi_1', amountMinor: 100 }, true)).resolves.toEqual({ outcome: 'COMPLETED', refundId: 're_1' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('uses a new key for a new attempt', async () => {
    answer({ id: 're_2', status: 'pending' });
    await Stripe.refund({ id: 'r1', attempt: 2, chargeId: 'pi_1', amountMinor: 100 });
    expect(fetchMock.mock.calls[0]?.[1].headers['Idempotency-Key']).toBe('refund-r1-2');
  });
  it('sends a refund once per refund record', async () => {
    answer({ id: 're_1', status: 'succeeded' });
    await expect(Stripe.refund({ id: 'r1', attempt: 1, chargeId: 'pi_1', amountMinor: 100 })).resolves.toEqual({ outcome: 'COMPLETED', refundId: 're_1' });
    expect(fetchMock.mock.calls[0]?.[1].headers['Idempotency-Key']).toBe('refund-r1-1');
  });
});

describe('SSLCOMMERZ', () => {
  const session = { reference: 'SF1', orderNumber: 'WEB-1', amount: '1950.50', itemCount: 1, customer: { name: 'A', email: 'a@example.com', phone: '1', address: 'x', city: 'Dhaka', postcode: '1000' }, returnUrl: 'http://shop/return', ipnUrl: 'http://shop/ipn' };
  it('makes transaction numbers of at most 30 characters', () => expect(SslCommerz.newReference()).toMatch(/^SF[0-9A-F]{26}$/));
  it('only opens a page that belongs to SSLCOMMERZ', async () => {
    answer({ status: 'SUCCESS', GatewayPageURL: 'https://sandbox.sslcommerz.com/pay/1' });
    await expect(SslCommerz.createSession(session)).resolves.toEqual({ reference: 'SF1', url: 'https://sandbox.sslcommerz.com/pay/1' });
    answer({ status: 'SUCCESS', GatewayPageURL: 'https://sslcommerz.com.evil.test/pay' });
    await expect(SslCommerz.createSession(session)).rejects.toThrow('not working right now');
  });
  it('does not ask the customer to try again when the store details are wrong', async () => {
    answer({ status: 'FAILED', failedreason: 'Store Password credential mismatch.' });
    await expect(SslCommerz.createSession(session)).rejects.toThrow('not working right now');
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('SSLCOMMERZ_STORE_PASSWORD'));
  });
  it('reads a validated payment and its risk', async () => {
    answer({ status: 'VALID', tran_id: 'SF1', bank_tran_id: 'b1', currency_type: 'BDT', currency_amount: '1950.50', risk_level: '1' });
    await expect(SslCommerz.validate('v1')).resolves.toEqual({ outcome: 'PAID', reference: 'SF1', chargeId: 'b1', amountMinor: 195050, currency: 'BDT', risky: true });
  });
  it('does not accept an unknown validation number', async () => {
    answer({ status: 'INVALID_TRANSACTION' });
    await expect(SslCommerz.validate('v1')).resolves.toEqual({ outcome: 'PENDING' });
  });
  it('keeps the password out of the log when the service is down', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));
    await expect(SslCommerz.check('SF1')).rejects.toThrow('did not answer');
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain('password');
  });
  it('waits for the bank after a refund request', async () => {
    answer({ status: 'success', refund_ref_id: 'rr1' });
    await expect(SslCommerz.refund({ id: paymentId, attempt: 1, chargeId: 'b1', amount: '10.00', reason: 'x' })).resolves.toEqual({ outcome: 'PROCESSING', refundId: 'rr1' });
    answer({ status: 'refunded', refund_ref_id: 'rr1' });
    await expect(SslCommerz.checkRefund('rr1')).resolves.toEqual({ outcome: 'COMPLETED', refundId: 'rr1' });
  });
});
