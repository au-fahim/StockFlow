import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import config from '../../config';
import { callGateway, CURRENCY, refused, type TGatewayResult, type TRefundResult, unavailable } from './gateway';

const base = () => `https://${config.sslcommerz.live ? 'securepay' : 'sandbox'}.sslcommerz.com`;
const credentials = () => ({ store_id: config.sslcommerz.storeId, store_passwd: config.sslcommerz.storePassword });
const text = z.coerce.string();

const sessionSchema = z.object({ status: text, GatewayPageURL: z.string().optional(), failedreason: z.string().optional() });
const validationSchema = z.object({
  status: text,
  tran_id: text.optional(),
  bank_tran_id: text.optional(),
  currency_type: text.optional(),
  currency_amount: text.optional(),
  risk_level: text.optional(),
});
const querySchema = z.object({ element: z.array(z.object({ val_id: text.nullish(), status: text })).nullish() });
const refundSchema = z.object({ status: text.optional(), refund_ref_id: text.nullish(), errorReason: text.nullish() });

const read = <T>(schema: z.ZodType<T>, body: unknown) => {
  const result = schema.safeParse(body);
  if (!result.success) throw unavailable();
  return result.data;
};

/** SSLCOMMERZ wants a new transaction number of at most 30 characters for each attempt. */
const newReference = () => `SF${randomBytes(13).toString('hex').toUpperCase()}`;

const query = async (path: string, params: Record<string, string>) =>
  (await callGateway('SSLCOMMERZ', `${base()}${path}?${new URLSearchParams({ ...params, ...credentials(), v: '1', format: 'json' })}`)).body;

interface ISessionInput {
  reference: string;
  orderNumber: string;
  amount: string;
  itemCount: number;
  customer: { name: string; email: string; phone: string; address: string; city: string; postcode: string };
  returnUrl: string;
  ipnUrl: string;
}

const createSession = async ({ customer, ...input }: ISessionInput) => {
  const { body } = await callGateway('SSLCOMMERZ', `${base()}/gwprocess/v4/api.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      ...credentials(),
      tran_id: input.reference,
      total_amount: input.amount,
      currency: CURRENCY,
      success_url: input.returnUrl,
      fail_url: input.returnUrl,
      cancel_url: input.returnUrl,
      ipn_url: input.ipnUrl,
      emi_option: '0',
      cus_name: customer.name.slice(0, 50),
      cus_email: customer.email.slice(0, 50),
      cus_phone: customer.phone.slice(0, 20),
      cus_add1: customer.address.slice(0, 50),
      cus_city: customer.city.slice(0, 50),
      cus_postcode: customer.postcode.slice(0, 30),
      cus_country: 'Bangladesh',
      shipping_method: 'NO',
      num_of_item: String(input.itemCount),
      product_name: `Order ${input.orderNumber}`,
      product_category: 'General',
      product_profile: 'general',
    }),
  });
  const session = sessionSchema.safeParse(body).data;
  const url = session?.GatewayPageURL ?? '';
  if (session?.status !== 'SUCCESS' || !/^https:\/\/([\w-]+\.)*sslcommerz\.com\//.test(url)) {
    const reason = session?.failedreason || 'no reason given';
    console.error(`SSLCOMMERZ refused a payment: ${reason}${/credential|store/i.test(reason) ? '. Check SSLCOMMERZ_STORE_ID, SSLCOMMERZ_STORE_PASSWORD and SSLCOMMERZ_LIVE' : ''}`);
    throw refused();
  }
  return { reference: input.reference, url };
};

/** Asks SSLCOMMERZ itself, so nothing that the browser sends is trusted. */
const validate = async (validationId: string): Promise<TGatewayResult> => {
  const result = read(validationSchema, await query('/validator/api/validationserverAPI.php', { val_id: validationId }));
  if (!['VALID', 'VALIDATED'].includes(result.status)) return { outcome: 'PENDING' };
  return {
    outcome: 'PAID',
    reference: result.tran_id ?? '',
    chargeId: result.bank_tran_id ?? '',
    amountMinor: Math.round(Number(result.currency_amount) * 100),
    currency: result.currency_type ?? '',
    risky: result.risk_level === '1',
  };
};

const TRANSACTIONS = '/validator/api/merchantTransIDvalidationAPI.php';

const check = async (reference: string): Promise<TGatewayResult> => {
  const { element } = read(querySchema, await query(TRANSACTIONS, { tran_id: reference }));
  const paid = element?.find((item) => item.val_id && ['VALID', 'VALIDATED'].includes(item.status));
  return paid?.val_id ? validate(paid.val_id) : { outcome: 'PENDING' };
};

const checkRefund = async (refundId: string): Promise<TRefundResult> => {
  const result = read(refundSchema, await query(TRANSACTIONS, { refund_ref_id: refundId }));
  return { outcome: result.status === 'refunded' ? 'COMPLETED' : result.status === 'cancelled' ? 'FAILED' : 'PROCESSING', refundId };
};

const refund = async (input: { id: string; attempt: number; chargeId: string; amount: string; reason: string }): Promise<TRefundResult> => {
  const reference = `RF${input.id.replaceAll('-', '').slice(0, 26)}${String(input.attempt).padStart(2, '0')}`;
  const result = read(refundSchema,
    await query(TRANSACTIONS, {
      bank_tran_id: input.chargeId,
      refund_amount: input.amount,
      refund_remarks: input.reason.slice(0, 255),
      refund_trans_id: reference,
      refe_id: reference,
    }),
  );
  if (!['success', 'processing'].includes(result.status ?? '')) {
    console.error('SSLCOMMERZ refused a refund:', result.errorReason ?? 'no reason given');
    return { outcome: 'FAILED', refundId: null };
  }
  // "success" only means that the bank received the request.
  return { outcome: 'PROCESSING', refundId: result.refund_ref_id || null };
};

export const SslCommerz = { newReference, createSession, validate, check, refund, checkRefund };
