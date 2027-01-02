import status from 'http-status';
import type z from 'zod';
import { invalidateCatalog } from '../../lib/cache';
import { announceOrder } from '../../lib/orderEvents';
import { prisma } from '../../lib/prisma';
import { Prisma } from '../../../generated/prisma/client';
import { type IAuthUser, requireMember } from '../../middlewares/auth';
import AppError from '../../utils/appError';
import { auditLog } from '../../utils/auditLog';
import { type IPaging, pageOf } from '../../utils/paging';
import { CustomerService } from '../customers/customer.service';
import { NotificationService } from '../notifications/notification.service';
import { releaseReservation, restock } from './return.stock';
import { toMinor, type TRefundResult } from '../payments/gateway';
import { canPayOnline } from '../payments/online.service';
import { openRefund, syncRefundedPayment } from '../payments/refund.ledger';
import { SslCommerz } from '../payments/sslcommerz';
import { Stripe } from '../payments/stripe';
import type { createReturnSchema, inspectSchema } from './return.validation';

export const DEFAULT_RETURN_DAYS = 30; // same as site.returnWindowDays on the storefront
const ANY_STAFF = ['ADMIN', 'MANAGER', 'STAFF'] as const;
const notFound = (what: string) => new AppError(status.NOT_FOUND, `${what} not found`);
const conflict = (message: string) => new AppError(status.CONFLICT, message);

export const returnDays = (settings: unknown) => {
  const days = (settings as { returnWindowDays?: unknown } | null)?.returnWindowDays;
  return typeof days === 'number' && days >= 0 ? days : DEFAULT_RETURN_DAYS;
};

type Actor = { userId: string; memberId?: string };
type Target = { businessId: string; branchId?: string | null; id: string };

/** Every business write is audited in the same transaction (team rule, see README). */
const audit = (
  tx: Prisma.TransactionClient,
  actor: Actor,
  action: string,
  entityType: 'Order' | 'ReturnRequest' | 'Refund',
  target: Target,
) =>
  auditLog(tx, {
    businessId: target.businessId,
    branchId: target.branchId ?? null,
    actorUserId: actor.userId,
    actorMemberId: actor.memberId ?? null,
    action,
    entityType,
    entityId: target.id,
  });

const withinWindow = (completedAt: Date | null, days: number) =>
  !!completedAt && Date.now() - completedAt.getTime() <= days * 86_400_000;

const orderParts = { items: true, payments: { select: { method: true, status: true } } } satisfies Prisma.OrderInclude;

/** Orders of one customer with what they can still do with each one. */
const describeOrders = async (businessId: string, orders: Prisma.OrderGetPayload<{ include: typeof orderParts }>[]) => {
  const business = await prisma.business.findUniqueOrThrow({ where: { id: businessId } });
  const requests = await prisma.returnRequest.findMany({
    where: { orderId: { in: orders.map(({ id }) => id) } },
    include: { items: true },
    orderBy: { createdAt: 'desc' },
  });
  return orders.map((order) => {
    const own = requests.filter((r) => r.orderId === order.id);
    const used = (itemId: string) =>
      own
        .filter((r) => r.status !== 'REJECTED' && r.status !== 'CANCELLED')
        .flatMap((r) => r.items)
        .filter((i) => i.orderItemId === itemId)
        .reduce((sum, i) => sum + i.quantity, 0);
    const items = order.items.map((i) => ({
      id: i.id,
      name: i.productNameSnapshot,
      quantity: i.quantity,
      returnable: i.quantity - used(i.id),
    }));
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.orderStatus,
      grandTotal: order.grandTotal.toFixed(2),
      placedAt: order.placedAt,
      items,
      returnStatus: own[0]?.status ?? null,
      canPay: canPayOnline(order),
      canCancel: order.orderStatus === 'PENDING_BRANCH_CONFIRMATION',
      canReturn:
        order.orderStatus === 'COMPLETED' &&
        withinWindow(order.completedAt, returnDays(business.settings)) &&
        items.some((i) => i.returnable > 0),
    };
  });
};

const myOrders = async (userId: string, paging: IPaging, orderNumber?: string) => {
  const customer = await CustomerService.ownProfile(userId);
  const where: Prisma.OrderWhereInput = {
    customerId: customer.id,
    ...(orderNumber ? { orderNumber: orderNumber.toUpperCase() } : {}),
  };
  const [orders, total] = await Promise.all([
    prisma.order.findMany({ where, include: orderParts, orderBy: [{ placedAt: 'desc' }, { id: 'desc' }], ...pageOf(paging) }),
    prisma.order.count({ where }),
  ]);
  return { items: await describeOrders(customer.businessId, orders), total };
};

const myOrder = async (userId: string, orderId: string) => {
  const customer = await CustomerService.ownProfile(userId);
  const order = await prisma.order.findFirst({ where: { id: orderId, customerId: customer.id }, include: orderParts });
  if (!order) throw notFound('Order');
  const [described] = await describeOrders(customer.businessId, [order]);
  return described;
};

const cancelOrder = async (userId: string, orderId: string) => {
  const customer = await CustomerService.ownProfile(userId);
  const order = await prisma.order.findFirst({
    where: { id: orderId, customerId: customer.id },
    include: { items: true },
  });
  if (!order) throw notFound('Order');
  await prisma.$transaction(async (tx) => {
    const won = await tx.order.updateMany({
      where: { id: order.id, orderStatus: 'PENDING_BRANCH_CONFIRMATION' },
      data: { orderStatus: 'CANCELLED' },
    });
    if (!won.count) throw conflict('This order can no longer be cancelled');
    for (const item of [...order.items].sort((a, b) => a.variantId.localeCompare(b.variantId))) {
      await releaseReservation(tx, {
        businessId: order.businessId,
        branchId: order.branchId,
        variantId: item.variantId,
        quantity: item.quantity,
        referenceId: order.id,
        actorId: userId,
      });
    }
    await tx.stockReservation.updateMany({ where: { orderId: order.id, status: 'ACTIVE' }, data: { status: 'RELEASED', releasedAt: new Date() } });
    // The update above holds the order, so a payment that arrives now waits and is refunded afterwards.
    const paid = await tx.payment.findMany({ where: { orderId: order.id, status: { in: ['PAID', 'REFUND_PENDING'] } }, select: { id: true } });
    for (const payment of paid) await openRefund(tx, payment.id, 'Order cancelled by the customer');
    await audit(tx, { userId }, 'ORDER_CANCELLED', 'Order', order);
  });
  await announceOrder(order.id);
  await invalidateCatalog();
  await NotificationService.notify(
    await NotificationService.branchUserIds(order.businessId, order.branchId),
    {
      businessId: order.businessId,
      branchId: order.branchId,
      type: 'ORDER',
      title: 'Order cancelled',
      message: `Order ${order.orderNumber} was cancelled by the customer`,
    },
  );
};

const create = async (userId: string, payload: z.infer<typeof createReturnSchema>) => {
  const customer = await CustomerService.ownProfile(userId);
  const business = await prisma.business.findUniqueOrThrow({ where: { id: customer.businessId } });
  const days = returnDays(business.settings);
  // Serializable: two requests at once cannot return the same units twice.
  const row = await prisma.$transaction(
    async (tx) => {
      const order = await tx.order.findFirst({
        where: { id: payload.orderId, customerId: customer.id },
        include: { items: true },
      });
      if (!order) throw notFound('Order');
      if (order.orderStatus !== 'COMPLETED' || !withinWindow(order.completedAt, days)) {
        throw new AppError(status.BAD_REQUEST, `Returns are accepted within ${days} days`);
      }
      const earlier = await tx.returnItem.findMany({
        where: {
          returnRequest: { orderId: order.id, status: { notIn: ['REJECTED', 'CANCELLED'] } },
        },
      });
      const seen = new Set<string>();
      for (const item of payload.items) {
        const line = order.items.find((i) => i.id === item.orderItemId);
        if (!line || seen.has(line.id)) throw new AppError(status.BAD_REQUEST, 'Invalid item');
        seen.add(line.id);
        const used = earlier
          .filter((e) => e.orderItemId === line.id)
          .reduce((sum, e) => sum + e.quantity, 0);
        if (used + item.quantity > line.quantity) throw conflict('Quantity was already returned');
      }
      const created = await tx.returnRequest.create({
        data: {
          businessId: order.businessId,
          branchId: order.branchId,
          orderId: order.id,
          customerId: customer.id,
          reason: payload.reason,
          items: { create: payload.items },
        },
        include: { items: true },
      });
      await audit(tx, { userId }, 'RETURN_REQUESTED', 'ReturnRequest', created);
      return created;
    },
    { isolationLevel: 'Serializable' },
  );
  await NotificationService.notify(
    await NotificationService.branchUserIds(row.businessId, row.branchId),
    {
      businessId: row.businessId,
      branchId: row.branchId,
      type: 'RETURN',
      title: 'New return request',
      message: payload.reason,
    },
  );
  return row;
};

const memberScope = ({ businessId, role, branchIds }: IAuthUser['memberships'][number]): Prisma.ReturnRequestWhereInput => ({
  businessId,
  ...(role !== 'ADMIN' ? { branchId: { in: branchIds } } : {}),
});

/** Staff see authorized businesses/branches; customers see their own requests. */
const scope = async (auth: IAuthUser, mine = false) => {
  const scopes = (mine ? [] : auth.memberships).map(memberScope);
  const customer = await prisma.customerProfile.findFirst({
    where: { userId: auth.userId },
    select: { id: true },
  });
  if (customer) scopes.push({ customerId: customer.id });
  if (scopes.length === 0) return { id: '00000000-0000-4000-8000-000000000000' };
  return { OR: scopes };
};

const list = async (auth: IAuthUser, paging: IPaging, { mine, businessId }: { mine: boolean; businessId?: string | undefined }) => {
  const where = businessId && !mine ? memberScope(requireMember(auth, [...ANY_STAFF], businessId)) : await scope(auth, mine);
  const [rows, total] = await Promise.all([
    prisma.returnRequest.findMany({ where, include: { items: true }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], ...pageOf(paging) }),
    prisma.returnRequest.count({ where }),
  ]);
  const orders = await prisma.order.findMany({
    where: {
      id: { in: rows.map((r) => r.orderId) },
      businessId: { in: [...new Set(rows.map((row) => row.businessId))] },
    },
    include: { items: true },
  });
  const items = rows.map((r) => {
    const order = orders.find((o) => o.id === r.orderId);
    return {
      ...r,
      orderNumber: order?.orderNumber,
      items: r.items.map((i) => ({
        ...i,
        name: order?.items.find((o) => o.id === i.orderItemId)?.productNameSnapshot,
      })),
    };
  });
  return { items, total };
};

const get = async (auth: IAuthUser, id: string) => {
  const row = await prisma.returnRequest.findFirst({
    where: { id, ...(await scope(auth)) },
    include: { items: true },
  });
  if (!row) throw notFound('Return');
  return row;
};

const forStaff = async (auth: IAuthUser, id: string, roles: readonly ('ADMIN' | 'MANAGER' | 'STAFF')[]) => {
  const businessIds = auth.memberships
    .filter((membership) => roles.includes(membership.role))
    .map((membership) => membership.businessId);
  const row = await prisma.returnRequest.findFirst({
    where: { id, businessId: { in: businessIds } },
    include: { items: true },
  });
  if (!row) throw notFound('Return');
  const member = requireMember(auth, [...roles], row.businessId, row.branchId);
  return { row, member };
};

const tellCustomer = async (
  row: { customerId: string; businessId: string; branchId: string },
  title: string,
  message: string,
) => {
  const customer = await prisma.customerProfile.findUniqueOrThrow({ where: { id: row.customerId } });
  await NotificationService.notify([customer.userId], {
    businessId: row.businessId,
    branchId: row.branchId,
    type: 'RETURN',
    title,
    message,
  });
};

const inspect = async (auth: IAuthUser, id: string, payload: z.infer<typeof inspectSchema>) => {
  const { row, member } = await forStaff(auth, id, ANY_STAFF);
  const conditions = new Map(payload.items.map((i) => [i.orderItemId, i.condition]));
  if (row.items.some((i) => !conditions.has(i.orderItemId))) {
    throw new AppError(status.BAD_REQUEST, 'Give a condition for every item');
  }
  await prisma.$transaction(async (tx) => {
    const won = await tx.returnRequest.updateMany({
      where: { id, businessId: row.businessId, status: 'REQUESTED' },
      data: { status: 'INSPECTED', inspectedBy: member.id },
    });
    if (!won.count) throw conflict('This return was already inspected');
    for (const item of row.items) {
      await tx.returnItem.update({
        where: {
          id: item.id,
          returnRequestId: row.id,
          returnRequest: { businessId: row.businessId },
        },
        data: { condition: conditions.get(item.orderItemId) ?? null },
      });
    }
    await audit(tx, { userId: auth.userId, memberId: member.id }, 'RETURN_INSPECTED', 'ReturnRequest', row);
  });
};

/** Stock comes back only here, after inspection. A pending refund is opened. */
const approve = async (auth: IAuthUser, id: string) => {
  const { row, member } = await forStaff(auth, id, ['ADMIN', 'MANAGER']);
  const order = await prisma.order.findFirst({
    where: { id: row.orderId, businessId: row.businessId },
    include: { items: true },
  });
  if (!order) throw notFound('Order');
  // Share of the order level discount applies to each returned line; delivery is not refunded.
  const paidRatio = order.subtotal.isZero()
    ? 0
    : order.grandTotal.minus(order.deliveryCharge).div(order.subtotal).toNumber();
  await prisma.$transaction(async (tx) => {
    const won = await tx.returnRequest.updateMany({
      where: { id, businessId: row.businessId, status: 'INSPECTED' },
      data: { status: 'APPROVED', decidedBy: member.id },
    });
    if (!won.count) throw conflict('Inspect the return first');
    let amount = 0;
    const items = await tx.returnItem.findMany({
      where: { returnRequestId: id, returnRequest: { businessId: row.businessId } },
    });
    for (const item of items) {
      const line = order.items.find((i) => i.id === item.orderItemId);
      if (!line || !item.condition) throw conflict('Return item is incomplete');
      amount += line.unitPrice.toNumber() * item.quantity * paidRatio;
      await restock(
        tx,
        {
          businessId: order.businessId,
          branchId: order.branchId,
          variantId: line.variantId,
          quantity: item.quantity,
          referenceId: id,
          actorId: auth.userId,
        },
        item.condition,
      );
    }
    const refundAmount = new Prisma.Decimal(amount.toFixed(2));
    await tx.$queryRaw`SELECT id FROM payments WHERE order_id = ${order.id}::uuid AND status IN ('PAID', 'REFUND_PENDING') FOR UPDATE`;
    const payments = await tx.payment.findMany({
      where: { orderId: order.id, status: { in: ['PAID', 'REFUND_PENDING'] } },
      include: { refunds: true },
      orderBy: { createdAt: 'asc' },
    });
    const eligiblePayment = payments.find((payment) => {
      const reserved = payment.refunds
        .filter((refund) => !['REJECTED', 'FAILED'].includes(refund.status))
        .reduce((sum, refund) => sum.plus(refund.amount), new Prisma.Decimal(0));
      return payment.amount.minus(reserved).gte(refundAmount);
    });
    if (!eligiblePayment) throw conflict('No captured payment has enough refundable balance');
    const refund = await tx.refund.create({
      data: {
        businessId: order.businessId,
        orderId: order.id,
        paymentId: eligiblePayment.id,
        returnRequestId: id,
        amount: refundAmount,
        reason: row.reason,
      },
    });
    await tx.payment.update({ where: { id: eligiblePayment.id }, data: { status: 'REFUND_PENDING' } });
    await audit(tx, { userId: auth.userId, memberId: member.id }, 'REFUND_CREATED', 'Refund', { businessId: order.businessId, branchId: order.branchId, id: refund.id });
    await audit(tx, { userId: auth.userId, memberId: member.id }, 'RETURN_APPROVED', 'ReturnRequest', row);
  });
  await invalidateCatalog();
  await tellCustomer(row, 'Return approved', `Your return for order ${order.orderNumber} was approved`);
};

const reject = async (auth: IAuthUser, id: string, note: string) => {
  const { row, member } = await forStaff(auth, id, ['ADMIN', 'MANAGER']);
  await prisma.$transaction(async (tx) => {
    const won = await tx.returnRequest.updateMany({
      where: { id, businessId: row.businessId, status: { in: ['REQUESTED', 'INSPECTED'] } },
      data: { status: 'REJECTED', decidedBy: member.id, note },
    });
    if (!won.count) throw conflict('This return was already decided');
    await audit(tx, { userId: auth.userId, memberId: member.id }, 'RETURN_REJECTED', 'ReturnRequest', row);
  });
  await tellCustomer(row, 'Return rejected', note);
};

const complete = async (auth: IAuthUser, id: string) => {
  const { row, member } = await forStaff(auth, id, ['ADMIN', 'MANAGER']);
  await prisma.$transaction(async (tx) => {
    const won = await tx.returnRequest.updateMany({
      where: { id, businessId: row.businessId, status: 'APPROVED' },
      data: { status: 'COMPLETED' },
    });
    if (!won.count) throw conflict('Only an approved return can be completed');
    await audit(tx, { userId: auth.userId, memberId: member.id }, 'RETURN_COMPLETED', 'ReturnRequest', row);
  });
};

/* Refunds: business-wide, so Admins only. */
const listRefunds = async (auth: IAuthUser, paging: IPaging, businessId?: string) => {
  const businessIds = auth.memberships
    .filter((membership) => membership.role === 'ADMIN' && (!businessId || membership.businessId === businessId))
    .map((membership) => membership.businessId);
  if (businessIds.length === 0) throw new AppError(status.FORBIDDEN, 'Not allowed');
  const where = { businessId: { in: businessIds } };
  const [rows, total] = await Promise.all([
    prisma.refund.findMany({
      where,
      include: { payment: { select: { id: true, method: true, status: true, provider: true } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      ...pageOf(paging),
    }),
    prisma.refund.count({ where }),
  ]);
  const orders = await prisma.order.findMany({
    where: {
      id: { in: rows.map((row) => row.orderId) },
      businessId: { in: businessIds },
    },
  });
  const items = rows.map((r) => ({
    ...r,
    amount: r.amount.toFixed(2),
    orderNumber: orders.find((o) => o.id === r.orderId)?.orderNumber,
  }));
  return { items, total };
};

const getRefund = async (auth: IAuthUser, id: string) => {
  const businessIds = auth.memberships.filter((membership) => membership.role === 'ADMIN').map((membership) => membership.businessId);
  if (businessIds.length === 0) throw new AppError(status.FORBIDDEN, 'Not allowed');
  const refund = await prisma.refund.findFirst({ where: { id, businessId: { in: businessIds } }, include: { payment: true } });
  if (!refund) throw notFound('Refund');
  return { ...refund, amount: refund.amount.toFixed(2), paymentAmount: refund.payment?.amount.toFixed(2) ?? null };
};

const createRefund = async (auth: IAuthUser, paymentId: string, amountInput: number, reason: string) => {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId }, include: { refunds: true } });
  if (!payment) throw notFound('Payment');
  const member = requireMember(auth, ['ADMIN'], payment.businessId);
  if (!['PAID', 'REFUND_PENDING'].includes(payment.status)) throw conflict('Refund requires a captured payment');
  const amount = new Prisma.Decimal(amountInput.toFixed(2));
  const alreadyAllocated = payment.refunds.filter((refund) => !['REJECTED', 'FAILED'].includes(refund.status)).reduce((sum, refund) => sum.plus(refund.amount), new Prisma.Decimal(0));
  if (amount.lte(0) || amount.gt(payment.amount.minus(alreadyAllocated))) throw conflict('Refund amount exceeds the remaining captured payment');
  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM payments WHERE id = ${paymentId}::uuid FOR UPDATE`;
    if (!locked.length) throw notFound('Payment');
    const fresh = await tx.payment.findUniqueOrThrow({ where: { id: paymentId }, include: { refunds: true } });
    const reserved = fresh.refunds.filter((refund) => !['REJECTED', 'FAILED'].includes(refund.status)).reduce((sum, refund) => sum.plus(refund.amount), new Prisma.Decimal(0));
    if (!['PAID', 'REFUND_PENDING'].includes(fresh.status) || amount.gt(fresh.amount.minus(reserved))) throw conflict('Payment no longer has enough refundable balance');
    const refund = await tx.refund.create({ data: { businessId: fresh.businessId, orderId: fresh.orderId, paymentId, amount, reason } });
    await tx.payment.update({ where: { id: paymentId }, data: { status: 'REFUND_PENDING' } });
    await audit(tx, { userId: auth.userId, memberId: member.id }, 'REFUND_CREATED', 'Refund', { businessId: fresh.businessId, id: refund.id });
    return { ...refund, amount: refund.amount.toFixed(2) };
  });
};

/** Sends the money back through the gateway that took it. Running it again only checks the result. */
const processOnlineRefund = async (actor: Actor, refund: Prisma.RefundGetPayload<{ include: { payment: true } }>) => {
  const { id, payment } = refund;
  if (!payment?.providerChargeId) throw conflict('This payment has no gateway reference to refund');
  const gateway = payment.provider === 'stripe' ? Stripe : SslCommerz;
  const { attempt } = refund;
  const input = { id, attempt, chargeId: payment.providerChargeId, amountMinor: toMinor(refund.amount), amount: refund.amount.toFixed(2), reason: refund.reason };
  const started = await prisma.refund.updateMany({ where: { id, status: 'APPROVED', attempt }, data: { status: 'PROCESSING', sentAt: new Date(), authorizedBy: actor.memberId ?? null } });
  let result: TRefundResult;
  if (started.count) {
    // Without an answer the refund stays in process, because the money may already be on its way.
    result = await gateway.refund(input);
  } else {
    const current = await prisma.refund.findUniqueOrThrow({ where: { id } });
    if (current.status !== 'PROCESSING' || current.attempt !== attempt) throw conflict('Refund is not approved');
    if (current.providerRefundId) result = await gateway.checkRefund(current.providerRefundId);
    // Stripe recognises a repeated request; SSLCOMMERZ could pay twice.
    else if (payment.provider === 'stripe') result = await Stripe.refund(input, true);
    else throw conflict('SSLCOMMERZ did not answer the first request. Check the SSLCOMMERZ merchant panel, then record here whether the money was sent');
  }
  const next = result.outcome === 'FAILED' ? 'APPROVED' : result.outcome;
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM payments WHERE id = ${payment.id}::uuid FOR UPDATE`;
    const moved = await tx.refund.updateMany({ where: { id, status: 'PROCESSING', attempt }, data: { status: next, ...(result.outcome === 'FAILED' ? { providerRefundId: null, attempt: attempt + 1 } : { providerRefundId: result.refundId }) } });
    if (!moved.count) return;
    await syncRefundedPayment(tx, payment.id);
    await audit(tx, actor, `REFUND_${result.outcome}`, 'Refund', refund);
  });
  if (result.outcome === 'FAILED') throw conflict('The payment service refused this refund. Check the payment there, then try again');
  return next;
};

const LOST_ANSWER_MS = 2 * 60_000;
/** An Admin records what the SSLCOMMERZ merchant panel shows when the answer to a refund was lost. */
const resolveRefund = async (auth: IAuthUser, id: string, sent: boolean) => {
  const businessIds = auth.memberships.filter((membership) => membership.role === 'ADMIN').map((membership) => membership.businessId);
  const refund = await prisma.refund.findFirst({ where: { id, businessId: { in: businessIds } }, include: { payment: true } });
  if (!refund) throw notFound('Refund');
  const member = requireMember(auth, ['ADMIN'], refund.businessId);
  const { payment, attempt } = refund;
  if (payment?.provider !== 'sslcommerz' || refund.status !== 'PROCESSING' || refund.providerRefundId) throw conflict('This refund does not need a manual result');
  if (refund.sentAt && Date.now() - refund.sentAt.getTime() < LOST_ANSWER_MS) throw conflict('This refund was sent less than two minutes ago. Please wait for the answer first');
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM payments WHERE id = ${payment.id}::uuid FOR UPDATE`;
    const moved = await tx.refund.updateMany({ where: { id, status: 'PROCESSING', providerRefundId: null, attempt }, data: sent ? { status: 'COMPLETED' } : { status: 'APPROVED', attempt: attempt + 1 } });
    if (!moved.count) throw conflict('This refund changed meanwhile. Reload the page');
    await syncRefundedPayment(tx, payment.id);
    await audit(tx, { userId: auth.userId, memberId: member.id }, sent ? 'REFUND_RECORDED_AS_SENT' : 'REFUND_RECORDED_AS_NOT_SENT', 'Refund', refund);
  });
  return sent ? 'COMPLETED' : 'APPROVED';
};

const moveRefund = async (
  auth: IAuthUser,
  id: string,
  from: 'PENDING' | 'APPROVED',
  to: 'APPROVED' | 'REJECTED' | 'COMPLETED',
) => {
  const businessIds = auth.memberships
    .filter((membership) => membership.role === 'ADMIN')
    .map((membership) => membership.businessId);
  const refund = await prisma.refund.findFirst({
    where: { id, businessId: { in: businessIds } },
    include: { payment: true },
  });
  if (!refund) throw notFound('Refund');
  const member = requireMember(auth, ['ADMIN'], refund.businessId);
  if (to === 'COMPLETED' && refund.payment?.method === 'ONLINE') return processOnlineRefund({ userId: auth.userId, memberId: member.id }, refund);
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM refunds WHERE id = ${id}::uuid AND business_id = ${refund.businessId}::uuid FOR UPDATE`;
    const won = await tx.refund.updateMany({
      where: { id, businessId: refund.businessId, status: from },
      data: { status: to, authorizedBy: member.id },
    });
    if (!won.count) throw conflict(`Refund is not ${from.toLowerCase()}`);
    if (refund.paymentId) {
      await syncRefundedPayment(tx, refund.paymentId);
    }
    await audit(tx, { userId: auth.userId, memberId: member.id }, `REFUND_${to}`, 'Refund', {
      businessId: refund.businessId,
      id,
    });
  });
  return to;
};

export const ReturnService = {
  myOrders,
  myOrder,
  cancelOrder,
  create,
  list,
  get,
  inspect,
  approve,
  reject,
  complete,
  listRefunds,
  getRefund,
  createRefund,
  moveRefund,
  resolveRefund,
};
