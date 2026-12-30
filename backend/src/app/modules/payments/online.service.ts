import status from 'http-status';
import type { Prisma } from '../../../generated/prisma/client';
import config from '../../config';
import { invalidateCatalog } from '../../lib/cache';
import { prisma } from '../../lib/prisma';
import AppError from '../../utils/appError';
import { auditLog } from '../../utils/auditLog';
import { CustomerService } from '../customers/customer.service';
import { NotificationService } from '../notifications/notification.service';
import { releaseActiveReservations } from '../orders/order.service';
import { CURRENCY, enabledProviders, type TGatewayResult, toMinor, type TProvider } from './gateway';
import { openRefund } from './refund.ledger';
import { SslCommerz } from './sslcommerz';
import { Stripe } from './stripe';

type Tx = Prisma.TransactionClient;
const MINUTE = 60_000;
/** Stock is held this long for one payment attempt. It is longer than a Stripe page stays open. */
export const PAYMENT_HOLD_MS = 35 * MINUTE;
/** After this time no new attempt can start, so retries cannot hold stock forever. */
const PAYMENT_START_MS = 60 * MINUTE;
const CLOSED_WITHOUT_SALE = ['CANCELLED', 'REJECTED', 'EXPIRED'];

const conflict = (message: string) => new AppError(status.CONFLICT, message);
const isProvider = (value: string | null): value is TProvider => value === 'stripe' || value === 'sslcommerz';

const lockOrder = async (tx: Tx, orderId: string) => {
  await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId}::uuid FOR UPDATE`;
  return tx.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { payments: { orderBy: { createdAt: 'asc' } }, customer: { include: { user: { select: { email: true } } } }, branch: { select: { name: true, address: true } }, _count: { select: { items: true } } },
  });
};
type LockedOrder = Awaited<ReturnType<typeof lockOrder>>;

export const canPayOnline = (order: { orderStatus: string; placedAt: Date; payments: { method: string; status: string }[] }) =>
  order.orderStatus === 'PENDING_BRANCH_CONFIRMATION' &&
  order.payments.some((payment) => payment.method === 'ONLINE') &&
  order.payments.every((payment) => ['PENDING', 'FAILED'].includes(payment.status)) &&
  Date.now() - order.placedAt.getTime() < PAYMENT_START_MS;

const ownOrderId = async (userId: string, orderId: string) => {
  const customer = await CustomerService.ownProfile(userId);
  const order = await prisma.order.findFirst({ where: { id: orderId, customerId: customer.id }, select: { id: true } });
  if (!order) throw new AppError(status.NOT_FOUND, 'Order not found');
  return order.id;
};

const openPage = async (order: LockedOrder, payment: { id: string; amount: Prisma.Decimal; providerPaymentId: string | null }, provider: TProvider) => {
  const customer = order.customer;
  if (!customer) throw conflict('This order has no customer');
  const back = `${config.frontend_url}/dashboard/user/orders/${order.id}`;
  if (provider === 'stripe') {
    return Stripe.createSession({
      paymentId: payment.id,
      orderNumber: order.orderNumber,
      amountMinor: toMinor(payment.amount),
      customer: {
        id: customer.stripeCustomerId,
        name: customer.name,
        email: customer.user.email,
        save: (stripeCustomerId) => prisma.customerProfile.update({ where: { id: customer.id }, data: { stripeCustomerId } }),
      },
      successUrl: `${back}?payment=done`,
      cancelUrl: `${back}?payment=cancelled`,
    });
  }
  const address = (order.fulfillmentDetails ?? {}) as Partial<Record<'phone' | 'line1' | 'city' | 'postalCode', string | null>>;
  const gateway = `${config.frontend_url}/api/v1/payments/sslcommerz`;
  return SslCommerz.createSession({
    reference: payment.providerPaymentId ?? '',
    orderNumber: order.orderNumber,
    amount: payment.amount.toFixed(2),
    itemCount: order._count.items,
    customer: {
      name: customer.name,
      email: customer.user.email,
      phone: address.phone || customer.phone || 'N/A',
      address: address.line1 || order.branch.address || order.branch.name,
      city: address.city || 'Dhaka',
      postcode: address.postalCode || '1000',
    },
    returnUrl: `${gateway}/return`,
    ipnUrl: `${gateway}/ipn`,
  });
};

/** Starts a payment attempt for the customer's own order and returns the gateway page. */
const start = async (userId: string, orderId: string, provider: TProvider) => {
  if (!enabledProviders().includes(provider)) throw new AppError(status.BAD_REQUEST, 'This way to pay is not available');
  const id = await ownOrderId(userId, orderId);
  // An earlier attempt may have been paid without the shop knowing yet.
  await syncOrder(id, provider);
  const { order, payment, replaced } = await prisma.$transaction(async (tx) => {
    const order = await lockOrder(tx, id);
    if (!canPayOnline(order)) throw conflict('This order can no longer be paid online');
    const pending = order.payments.filter((item) => item.status === 'PENDING');
    const unused = pending.find((item) => !item.provider);
    const replaced = pending.filter((item) => item.provider);
    await tx.payment.updateMany({ where: { id: { in: replaced.map((item) => item.id) } }, data: { status: 'FAILED' } });
    const data = { provider, providerPaymentId: provider === 'sslcommerz' ? SslCommerz.newReference() : null };
    const payment = unused
      ? await tx.payment.update({ where: { id: unused.id }, data })
      : await tx.payment.create({ data: { ...data, businessId: order.businessId, orderId: id, method: 'ONLINE', amount: order.grandTotal, idempotencyKey: `online:${id}:${order.payments.length + 1}` } });
    await tx.stockReservation.updateMany({ where: { orderId: id, status: 'ACTIVE' }, data: { expiresAt: new Date(Date.now() + PAYMENT_HOLD_MS) } });
    return { order, payment, replaced };
  });
  await Promise.all(replaced.map((item) => (item.provider === 'stripe' && item.providerPaymentId ? Stripe.closeSession(item.providerPaymentId) : undefined)));
  const page = await openPage(order, payment, provider);
  const saved = await prisma.payment.updateMany({ where: { id: payment.id, status: 'PENDING' }, data: { providerPaymentId: page.reference } });
  if (!saved.count) {
    // Another tab started a newer attempt meanwhile. Only one page may stay open.
    if (provider === 'stripe') await Stripe.closeSession(page.reference);
    throw conflict('This payment was started again somewhere else. Please use the newest payment page');
  }
  return { url: page.url };
};

const tellPeople = async (order: LockedOrder, risky: boolean, refunding: boolean) => {
  const base = { businessId: order.businessId, branchId: order.branchId, type: 'ORDER' as const };
  if (order.customer) {
    await NotificationService.notify([order.customer.userId], { ...base, title: 'Payment received', message: refunding ? `We received an extra payment for order ${order.orderNumber} and will refund it` : `Your payment for order ${order.orderNumber} arrived` });
  }
  await NotificationService.notify(await NotificationService.branchUserIds(order.businessId, order.branchId), {
    ...base,
    title: refunding ? 'Payment needs a refund' : 'Online order paid',
    message: refunding
      ? `Order ${order.orderNumber} was paid after it closed, or paid twice. Approve the refund on the Returns page`
      : `Order ${order.orderNumber} is paid and waits for confirmation${risky ? '. The payment service marked it as risky, so check with the customer first' : ''}`,
  });
};

/** The only code that marks an online payment as paid. Repeated answers change nothing. */
const settle = async (paymentId: string, result: TGatewayResult) => {
  if (result.outcome === 'PENDING') return;
  const known = await prisma.payment.findUnique({ where: { id: paymentId }, select: { orderId: true } });
  if (!known) return;
  const done = await prisma.$transaction(async (tx) => {
    const order = await lockOrder(tx, known.orderId);
    const payment = order.payments.find((item) => item.id === paymentId);
    if (payment?.method !== 'ONLINE' || !payment.provider) return null;
    if (result.outcome === 'FAILED') {
      // A failure never undoes a payment that arrived.
      await tx.payment.updateMany({ where: { id: paymentId, status: 'PENDING' }, data: { status: 'FAILED' } });
      return null;
    }
    const matches = result.reference === payment.providerPaymentId && result.amountMinor === toMinor(payment.amount) && result.currency.toUpperCase() === CURRENCY && Boolean(result.chargeId);
    await tx.paymentEvent.createMany({
      data: {
        paymentId,
        provider: payment.provider,
        providerEventId: `${result.reference}:${matches ? 'paid' : 'mismatch'}`,
        eventType: matches ? 'PAID' : 'MISMATCH',
        payload: { amountMinor: result.amountMinor, currency: result.currency },
        processedAt: matches ? new Date() : null,
      },
      skipDuplicates: true,
    });
    if (!matches) {
      console.error(`Payment ${paymentId} was not accepted: the gateway reported another amount, currency or reference`);
      return null;
    }
    // Success can follow a failure, for example when the first card was declined.
    const moved = await tx.payment.updateMany({ where: { id: paymentId, status: { in: ['PENDING', 'FAILED'] } }, data: { status: 'PAID', paidAt: new Date(), providerChargeId: result.chargeId } });
    if (!moved.count) return null;
    await auditLog(tx, { businessId: order.businessId, branchId: order.branchId, action: 'PAYMENT_ONLINE_PAID', entityType: 'Payment', entityId: paymentId, metadata: { provider: payment.provider, amount: payment.amount.toFixed(2), orderNumber: order.orderNumber, risky: result.risky ?? false } });
    const closed = CLOSED_WITHOUT_SALE.includes(order.orderStatus);
    const refunding = closed || order.payments.some((item) => item.id !== paymentId && !['PENDING', 'FAILED'].includes(item.status));
    if (refunding) await openRefund(tx, paymentId, closed ? 'Paid after the order was closed' : 'Order was paid twice');
    else await tx.stockReservation.updateMany({ where: { orderId: order.id, status: 'ACTIVE' }, data: { expiresAt: null } });
    return { order, refunding };
  });
  if (done) await tellPeople(done.order, result.outcome === 'PAID' && Boolean(result.risky), done.refunding).catch((error: unknown) => console.error('Payment notification failed:', error));
};

const ask = (provider: TProvider, reference: string) => (provider === 'stripe' ? Stripe.check(reference) : SslCommerz.check(reference));

/**
 * Asks the gateways about unfinished attempts. Covers messages that never arrived.
 * With `needed`, trouble at another gateway is only logged: a late double payment is refunded anyway.
 */
const syncOrder = async (orderId: string, needed?: TProvider) => {
  const attempts = await prisma.payment.findMany({ where: { orderId, method: 'ONLINE', status: { in: ['PENDING', 'FAILED'] }, providerPaymentId: { not: null } } });
  const enabled = enabledProviders();
  for (const { id, provider, providerPaymentId } of attempts) {
    if (!isProvider(provider) || !enabled.includes(provider) || !providerPaymentId) continue;
    try {
      await settle(id, await ask(provider, providerPaymentId));
    } catch (error) {
      if (!needed || needed === provider) throw error;
      console.error(`Payment ${id} could not be checked:`, error instanceof Error ? error.message : error);
    }
  }
};

const refresh = async (userId: string, orderId: string) => {
  const id = await ownOrderId(userId, orderId);
  await syncOrder(id);
  const payments = await prisma.payment.findMany({ where: { orderId: id }, select: { status: true } });
  return { paid: payments.some((payment) => ['PAID', 'REFUND_PENDING', 'REFUNDED'].includes(payment.status)) };
};

/** Handles the browser return and the server message of SSLCOMMERZ. Returns the order to show. */
const sslCommerzResult = async (body: { tran_id?: unknown; val_id?: unknown; status?: unknown }) => {
  if (typeof body.tran_id !== 'string' || !config.sslcommerz.storeId) return null;
  const payment = await prisma.payment.findFirst({ where: { provider: 'sslcommerz', providerPaymentId: body.tran_id }, select: { id: true, orderId: true } });
  if (!payment) return null;
  if (typeof body.val_id === 'string' && body.val_id) await settle(payment.id, await SslCommerz.validate(body.val_id));
  else if (body.status === 'FAILED' || body.status === 'CANCELLED') await settle(payment.id, { outcome: 'FAILED' });
  return { orderId: payment.orderId, outcome: body.status === 'CANCELLED' ? 'cancelled' : body.status === 'FAILED' ? 'failed' : 'done' };
};

const stripeResult = async (body: unknown, signature: string | undefined) => {
  const event = Stripe.readWebhook(body, signature);
  if (event) await settle(event.paymentId, event.result);
};

const expireOrder = async (orderId: string) => {
  await syncOrder(orderId);
  const order = await prisma.$transaction(async (tx) => {
    const order = await lockOrder(tx, orderId);
    const overdue = await tx.stockReservation.count({ where: { orderId, status: 'ACTIVE', expiresAt: { lte: new Date() } } });
    if (!overdue || order.orderStatus !== 'PENDING_BRANCH_CONFIRMATION' || order.payments.some((item) => !['PENDING', 'FAILED'].includes(item.status))) return null;
    await releaseActiveReservations(tx, orderId, { userId: null });
    await tx.payment.updateMany({ where: { orderId, status: 'PENDING' }, data: { status: 'FAILED' } });
    await tx.order.update({ where: { id: orderId }, data: { orderStatus: 'EXPIRED' } });
    await tx.orderStatusHistory.create({ data: { orderId, fromStatus: order.orderStatus, toStatus: 'EXPIRED', reason: 'Not paid in time' } });
    await auditLog(tx, { businessId: order.businessId, branchId: order.branchId, action: 'ORDER_EXPIRED', entityType: 'Order', entityId: orderId, metadata: { orderNumber: order.orderNumber } });
    return order;
  });
  if (!order) return;
  await invalidateCatalog();
  if (order.customer) {
    await NotificationService.notify([order.customer.userId], { businessId: order.businessId, branchId: order.branchId, type: 'ORDER', title: 'Order expired', message: `Order ${order.orderNumber} was not paid in time, so it was closed` });
  }
};

/** Releases the stock of online orders that nobody paid. */
const expireUnpaid = async () => {
  const rows = await prisma.stockReservation.findMany({
    where: { status: 'ACTIVE', expiresAt: { lte: new Date() }, order: { orderStatus: 'PENDING_BRANCH_CONFIRMATION' } },
    select: { orderId: true },
    distinct: ['orderId'],
    orderBy: { expiresAt: 'asc' },
    take: 25,
  });
  for (const { orderId } of rows) {
    // When a gateway cannot answer, the order is tried again in the next round.
    await expireOrder(orderId).catch((error: unknown) => console.error(`Order ${orderId} could not be expired:`, error instanceof Error ? error.message : error));
  }
};

export const startPaymentExpiry = () => {
  let busy = false;
  return setInterval(() => {
    if (busy) return;
    busy = true;
    expireUnpaid()
      .catch((error: unknown) => console.error('Checking unpaid orders failed:', error))
      .finally(() => { busy = false; });
  }, MINUTE).unref();
};

const listCards = async (userId: string) => {
  const { stripeCustomerId } = await CustomerService.ownProfile(userId);
  return stripeCustomerId && enabledProviders().includes('stripe') ? Stripe.listCards(stripeCustomerId).catch((error: unknown) => {
    if (error instanceof AppError) throw error;
    return [];
  }) : [];
};

const removeCard = async (userId: string, cardId: string) => {
  const { stripeCustomerId } = await CustomerService.ownProfile(userId);
  if (!stripeCustomerId || !enabledProviders().includes('stripe')) throw new AppError(status.NOT_FOUND, 'Saved card not found');
  await Stripe.removeCard(stripeCustomerId, cardId);
};

export const OnlinePaymentService = { start, refresh, settle, sslCommerzResult, stripeResult, expireUnpaid, listCards, removeCard };
