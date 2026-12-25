import status from 'http-status';
import type { Payment } from '../../../generated/prisma/client';
import { afterCommit } from '../../lib/afterCommit';
import { prisma } from '../../lib/prisma';
import { emitEvent } from '../../lib/realtime';
import type { IAuthUser } from '../../middlewares/auth';
import AppError from '../../utils/appError';
import { auditLog } from '../../utils/auditLog';
import { isClosedWithoutSale } from '../orders/order.lifecycle';
import { OrderService } from '../orders/order.service';
import { activeProvider, CURRENCY, createSession, type IGatewayEvent, toMinor } from './gateway';
import { openRefund, paymentStatusOf } from './payment.ledger';

const WAITING_FOR_BRANCH_MS = 24 * 3_600_000;
const conflict = (message: string) => new AppError(status.CONFLICT, message);

const view = (p: Payment) => ({
  id: p.id,
  orderId: p.orderId,
  method: p.method,
  status: p.status,
  amount: p.amount.toFixed(2),
  paidAt: p.paidAt,
  createdAt: p.createdAt,
});

/** Starts (or continues) the online payment of the customer's own order. */
const createIntent = async (userId: string, orderId: string) => {
  const provider = activeProvider();
  const own = await OrderService.forCustomer({ userId }, orderId);
  const payment = await prisma.$transaction(async (tx) => {
    const order = await OrderService.lockOrder(tx, own.id);
    if (!order.payments.some((p) => p.method === 'ONLINE')) {
      throw conflict('This order is not paid online');
    }
    if (order.orderStatus !== 'PENDING_BRANCH_CONFIRMATION') {
      throw conflict('This order can no longer be paid');
    }
    if (paymentStatusOf(order) === 'PAID') throw conflict('This order is already paid');
    const held = await tx.stockReservation.count({
      where: { orderId: order.id, status: 'ACTIVE', expiresAt: { gt: new Date() } },
    });
    if (!held) throw conflict('The time to pay for this order has passed');
    const open = order.payments.find((p) => p.status === 'PENDING');
    if (open) {
      if (open.gatewayProvider && open.gatewayProvider !== provider) {
        throw conflict('This payment was started with another provider');
      }
      return tx.payment.update({ where: { id: open.id }, data: { gatewayProvider: provider } });
    }
    // The earlier attempt failed: keep it as history and start a new one.
    return tx.payment.create({
      data: {
        businessId: order.businessId,
        orderId: order.id,
        method: 'ONLINE',
        amount: order.grandTotal,
        gatewayProvider: provider,
        idempotencyKey: `${order.id}:${order.payments.length + 1}`,
      },
    });
  });
  const amountMinor = toMinor(payment.amount);
  const session = await createSession(provider, {
    paymentId: payment.id,
    orderId: own.id,
    orderNumber: own.orderNumber,
    amountMinor,
  });
  await prisma.payment.update({
    where: { id: payment.id },
    data: { gatewayReference: session.reference },
  });
  return {
    paymentId: payment.id,
    provider,
    reference: session.reference,
    checkoutUrl: session.url,
    amount: payment.amount.toFixed(2),
    currency: CURRENCY.toUpperCase(),
  };
};

/**
 * The only code that marks an online payment as paid. The signature was already checked.
 * Each provider event is stored once; a repeated one changes nothing.
 */
const handleEvent = async (event: IGatewayEvent) => {
  const known = await prisma.payment.findUnique({ where: { id: event.paymentId } });
  if (!known) {
    console.error(`Payment event ${event.eventId} is for an unknown payment`);
    return;
  }
  const changed = await prisma.$transaction(async (tx) => {
    const order = await OrderService.lockOrder(tx, known.orderId);
    const payment = order.payments.find((p) => p.id === known.id) ?? known;
    const matches =
      payment.method === 'ONLINE' &&
      payment.gatewayProvider === event.provider &&
      payment.gatewayReference === event.reference &&
      toMinor(payment.amount) === event.amountMinor &&
      event.currency.toLowerCase() === CURRENCY;
    const stored = await tx.paymentEvent.createMany({
      data: {
        paymentId: payment.id,
        providerEventId: event.eventId,
        eventType: event.eventType,
        payloadSafe: {
          reference: event.reference,
          amountMinor: event.amountMinor,
          currency: event.currency,
        },
        signatureVerified: true,
        processedAt: matches ? new Date() : null,
      },
      skipDuplicates: true,
    });
    if (!stored.count) return null;
    if (!matches) {
      console.error(`Payment event ${event.eventId} does not match payment ${payment.id}`);
      return null;
    }
    const failed = event.outcome === 'FAILED';
    const moved = await tx.payment.updateMany({
      // A success can follow a failure. A failure never undoes a payment that arrived.
      where: { id: payment.id, status: { in: failed ? ['PENDING'] : ['PENDING', 'FAILED'] } },
      data: failed ? { status: 'FAILED' } : { status: 'PAID', paidAt: new Date() },
    });
    if (!moved.count) return null;
    await auditLog(tx, {
      businessId: order.businessId,
      branchId: order.branchId,
      action: failed ? 'PAYMENT_FAILED' : 'PAYMENT_PAID',
      entityType: 'Payment',
      entityId: payment.id,
      metadata: { orderId: order.id, provider: event.provider },
    });
    if (failed) return order;
    const paidTwice = order.payments.some((p) => p.id !== payment.id && p.status === 'PAID');
    if (isClosedWithoutSale(order.orderStatus) || paidTwice) {
      const reason = paidTwice ? 'Order was paid twice' : 'Payment arrived after the order closed';
      await openRefund(tx, { ...payment, status: 'PAID' }, reason);
    } else {
      // Paid in time: the branch now gets the normal time to confirm.
      await tx.stockReservation.updateMany({
        where: { orderId: order.id, status: 'ACTIVE' },
        data: { expiresAt: new Date(Date.now() + WAITING_FOR_BRANCH_MS) },
      });
    }
    return order;
  }, OrderService.TX);
  if (!changed) return;
  await afterCommit(() =>
    emitEvent(
      'order.status_updated',
      { ...changed, userId: changed.customer?.userId },
      changed.id,
      { orderStatus: changed.orderStatus },
    ),
  );
};

/** Cash that a branch member received for COD or pay-at-pickup. Never for online payments. */
const recordCash = async (auth: IAuthUser, paymentId: string, amount: number) => {
  const known = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!known) throw new AppError(status.NOT_FOUND, 'Payment not found');
  const { member, order: found } = await OrderService.forStaff(
    auth,
    known.orderId,
    'payment.collect',
  );
  if (known.method === 'ONLINE') {
    throw new AppError(status.FORBIDDEN, 'Only the payment provider can confirm this payment');
  }
  const updated = await prisma.$transaction(async (tx) => {
    const order = await OrderService.lockOrder(tx, found.id);
    const due =
      known.method === 'COD'
        ? ['OUT_FOR_DELIVERY', 'COMPLETED'].includes(order.orderStatus)
        : order.orderStatus === 'READY_FOR_PICKUP';
    if (!due) throw conflict('Payment is not due at this stage of the order');
    if (!known.amount.equals(amount)) {
      throw conflict(`The amount due is ${known.amount.toFixed(2)}`);
    }
    const moved = await tx.payment.updateMany({
      where: { id: paymentId, status: 'PENDING' },
      data: { status: 'PAID', paidAt: new Date(), recordedById: member.id },
    });
    if (!moved.count) throw conflict('This payment was already recorded');
    await auditLog(tx, {
      businessId: order.businessId,
      branchId: order.branchId,
      actorUserId: auth.userId,
      actorMemberId: member.id,
      action: 'PAYMENT_COLLECTED',
      entityType: 'Payment',
      entityId: paymentId,
      metadata: { orderId: order.id, method: known.method, amount: known.amount.toFixed(2) },
    });
    return tx.payment.findUniqueOrThrow({ where: { id: paymentId } });
  }, OrderService.TX);
  return view(updated);
};

const get = async (auth: IAuthUser, paymentId: string) => {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) throw new AppError(status.NOT_FOUND, 'Payment not found');
  await OrderService.forReader(auth, payment.orderId);
  return view(payment);
};

const listForOrder = async (auth: IAuthUser, orderId: string) =>
  (await OrderService.forReader(auth, orderId)).payments.map(view);

export const PaymentService = { createIntent, handleEvent, recordCash, get, listForOrder };
