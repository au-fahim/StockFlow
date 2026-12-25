import bcrypt from 'bcrypt';
import status from 'http-status';
import { randomInt } from 'node:crypto';
import {
  type FulfillmentType,
  type OrderSource,
  type OrderStatus,
  type PaymentMethod,
  Prisma,
} from '../../../generated/prisma/client';
import type { Permission } from '../../config/permissions';
import { branchScope, requireBranchPermission } from '../../lib/access';
import { afterCommit } from '../../lib/afterCommit';
import { prisma } from '../../lib/prisma';
import { emitEvent } from '../../lib/realtime';
import type { IAuthUser } from '../../middlewares/auth';
import AppError from '../../utils/appError';
import { auditLog } from '../../utils/auditLog';
import { InventoryService } from '../inventory/inventory.service';
import { NotificationService } from '../notifications/notification.service';
import { openRefund, paymentStatusOf } from '../payments/payment.ledger';
import { canMove, FULFILLMENT_STATUS, isClosedWithoutSale } from './order.lifecycle';
import type { IPricedLine, ITotals } from './pricing';

type Tx = Prisma.TransactionClient;

const PICKUP_CODE_HOURS = 48;
const PICKUP_CODE_ATTEMPTS = 5;
/** Order numbers are handed out one at a time per business, so allow some queueing. */
const TX = { maxWait: 10_000, timeout: 15_000 };

const conflict = (message: string) => new AppError(status.CONFLICT, message);
const notFound = () => new AppError(status.NOT_FOUND, 'Order not found');

const orderInclude = {
  items: true,
  payments: { orderBy: { createdAt: 'asc' } },
  fulfillment: true,
  customer: { select: { id: true, userId: true, name: true, phone: true } },
  branch: { select: { id: true, name: true, code: true, address: true, phone: true } },
} satisfies Prisma.OrderInclude;
export type FullOrder = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

export interface IActor {
  userId?: string;
  memberId?: string;
  reason?: string | undefined;
}

export interface INewOrder {
  businessId: string;
  branchId: string;
  source: OrderSource;
  fulfillmentType: FulfillmentType;
  status: OrderStatus;
  customerId?: string;
  lines: IPricedLine[];
  totals: ITotals;
  payment: { method: PaymentMethod; collected: boolean };
  address?: { id: string; snapshot: Prisma.InputJsonObject };
  idempotencyKey: string;
  actor: IActor;
}

const findByKey = (key: string) =>
  prisma.order.findUnique({ where: { idempotencyKey: key }, include: orderInclude });

/**
 * The only way an order is created, for both POS and checkout. `moveStock` runs in the same
 * transaction, so the order, payment, stock and ledger are saved together or not at all.
 * A retry with the same key returns the first order.
 */
const createOrder = async (
  input: INewOrder,
  moveStock: (tx: Tx, order: { id: string; businessId: string; branchId: string }) => Promise<void>,
): Promise<{ order: FullOrder; replayed: boolean }> => {
  const existing = await findByKey(input.idempotencyKey);
  if (existing) return { order: existing, replayed: true };
  const { actor, totals, payment } = input;
  try {
    const order = await prisma.$transaction(async (tx) => {
      const { orderSeq } = await tx.business.update({
        where: { id: input.businessId },
        data: { orderSeq: { increment: 1 } },
        select: { orderSeq: true },
      });
      const now = new Date();
      const row = await tx.order.create({
        data: {
          businessId: input.businessId,
          branchId: input.branchId,
          orderNumber: `ORD-${orderSeq}`,
          source: input.source,
          customerId: input.customerId ?? null,
          createdByMemberId: actor.memberId ?? null,
          fulfillmentType: input.fulfillmentType,
          orderStatus: input.status,
          ...totals,
          idempotencyKey: input.idempotencyKey,
          placedAt: now,
          completedAt: input.status === 'COMPLETED' ? now : null,
          items: {
            create: input.lines.map((l) => ({
              variantId: l.variantId,
              productNameSnapshot: l.productName,
              skuSnapshot: l.sku,
              variantSnapshot: { name: l.variantName, attributes: l.attributes, barcode: l.barcode },
              unitPrice: l.unitPrice,
              quantity: l.quantity,
              discount: l.discount,
              offerId: l.offerId,
            })),
          },
          orderStatusHistorys: {
            create: {
              newStatus: input.status,
              actorUserId: actor.userId ?? null,
              actorMemberId: actor.memberId ?? null,
            },
          },
        },
      });
      if (input.fulfillmentType !== 'IN_STORE') {
        await tx.fulfillment.create({
          data: {
            orderId: row.id,
            branchId: row.branchId,
            type: input.fulfillmentType,
            addressId: input.address?.id ?? null,
            ...(input.address ? { deliveryAddressSnapshot: input.address.snapshot } : {}),
          },
        });
      }
      if (!totals.grandTotal.isZero()) {
        await tx.payment.create({
          data: {
            businessId: row.businessId,
            orderId: row.id,
            method: payment.method,
            amount: totals.grandTotal,
            idempotencyKey: `${row.id}:1`,
            ...(payment.collected
              ? { status: 'PAID', paidAt: now, recordedById: actor.memberId ?? null }
              : {}),
          },
        });
      }
      await moveStock(tx, row);
      await audit(tx, row, 'ORDER_CREATED', actor, { source: input.source });
      return tx.order.findUniqueOrThrow({ where: { id: row.id }, include: orderInclude });
    }, TX);
    return { order, replayed: false };
  } catch (error) {
    // Two identical requests at once: the second waits, then finds the first one's order.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const winner = await findByKey(input.idempotencyKey);
      if (winner) return { order: winner, replayed: true };
    }
    throw error;
  }
};

const audit = (
  tx: Tx,
  order: { id: string; businessId: string; branchId: string },
  action: string,
  actor: IActor,
  metadata: Prisma.InputJsonObject = {},
) =>
  auditLog(tx, {
    businessId: order.businessId,
    branchId: order.branchId,
    actorUserId: actor.userId ?? null,
    actorMemberId: actor.memberId ?? null,
    action,
    entityType: 'Order',
    entityId: order.id,
    metadata: { ...metadata, ...(actor.reason ? { reason: actor.reason } : {}) },
  });

/** Locks the order, so status changes, payments and expiry of one order run one at a time. */
const lockOrder = async (tx: Tx, orderId: string): Promise<FullOrder> => {
  await tx.$queryRaw`SELECT 1 FROM "orders" WHERE "id" = ${orderId}::uuid FOR UPDATE`;
  return tx.order.findUniqueOrThrow({ where: { id: orderId }, include: orderInclude });
};

/** Moves a locked order to its next status, with every effect on stock and payments. */
const transition = async (tx: Tx, order: FullOrder, to: OrderStatus, actor: IActor) => {
  const from = order.orderStatus;
  if (!canMove(from, to)) {
    throw conflict(`An order that is ${label(from)} cannot become ${label(to)}`);
  }
  if (to === 'READY_FOR_PICKUP' && order.fulfillmentType !== 'PICKUP') {
    throw conflict('This order is for delivery');
  }
  if (to === 'OUT_FOR_DELIVERY' && order.fulfillmentType !== 'DELIVERY') {
    throw conflict('This order is for pickup');
  }
  const paid = paymentStatusOf(order) === 'PAID';
  if (to === 'CONFIRMED' && order.payments.some((p) => p.method === 'ONLINE') && !paid) {
    throw conflict('The online payment has not arrived yet');
  }
  if (to === 'COMPLETED' && order.fulfillmentType === 'PICKUP' && !paid) {
    throw conflict('Collect the payment first');
  }
  const now = new Date();
  await tx.order.update({
    where: { id: order.id },
    data: { orderStatus: to, ...(to === 'COMPLETED' ? { completedAt: now } : {}) },
  });
  await tx.orderStatusHistory.create({
    data: {
      orderId: order.id,
      oldStatus: from,
      newStatus: to,
      reason: actor.reason ?? null,
      actorUserId: actor.userId ?? null,
      actorMemberId: actor.memberId ?? null,
    },
  });
  const fulfillment = FULFILLMENT_STATUS[to];
  if (fulfillment) {
    await tx.fulfillment.updateMany({
      where: { orderId: order.id },
      data: {
        status: fulfillment,
        ...(to === 'OUT_FOR_DELIVERY' ? { dispatchedAt: now } : {}),
        ...(to === 'COMPLETED' ? { deliveredAt: now } : {}),
      },
    });
  }
  if (to === 'COMPLETED') {
    await InventoryService.closeReservations(tx, order, 'CONSUMED', actor.memberId);
  }
  if (isClosedWithoutSale(to)) {
    const outcome = to === 'EXPIRED' ? 'EXPIRED' : 'RELEASED';
    await InventoryService.closeReservations(tx, order, outcome, actor.memberId, actor.reason);
    await tx.payment.updateMany({
      where: { orderId: order.id, status: 'PENDING' },
      data: { status: 'FAILED' },
    });
    for (const payment of order.payments) {
      await openRefund(tx, payment, actor.reason ?? `Order ${label(to)}`);
    }
  }
  await audit(tx, order, `ORDER_${to}`, actor);
};

const label = (value: string) => value.toLowerCase().replaceAll('_', ' ');

const MESSAGES: Partial<Record<OrderStatus, string>> = {
  CONFIRMED: 'was confirmed',
  PROCESSING: 'is being prepared',
  READY_FOR_PICKUP: 'is ready. Open the order to get your pickup code',
  OUT_FOR_DELIVERY: 'is on its way',
  COMPLETED: 'is complete',
  REJECTED: 'was rejected by the branch',
  CANCELLED: 'was cancelled',
  EXPIRED: 'expired before it was confirmed',
  DELIVERY_FAILED: 'could not be delivered',
};

const announce = (order: FullOrder, to: OrderStatus, actorUserId?: string) =>
  afterCommit(
    () =>
      to === 'COMPLETED' || isClosedWithoutSale(to)
        ? InventoryService.stockChanged(
            order.businessId,
            order.branchId,
            order.items.map((i) => i.variantId),
          )
        : undefined,
    () =>
      emitEvent(
        'order.status_updated',
        {
          businessId: order.businessId,
          branchId: order.branchId,
          userId: order.customer?.userId,
        },
        order.id,
        { orderStatus: to },
      ),
    () =>
      order.customer && order.customer.userId !== actorUserId
        ? NotificationService.notify([order.customer.userId], {
            businessId: order.businessId,
            branchId: order.branchId,
            type: 'ORDER',
            title: `Order ${order.orderNumber}`,
            message: `Your order ${MESSAGES[to] ?? label(to)}`,
          })
        : undefined,
  );

/** Locks, moves, commits, then tells everyone. `also` adds work to the same transaction. */
const move = async (
  orderId: string,
  to: OrderStatus,
  actor: IActor,
  also?: (tx: Tx, order: FullOrder) => Promise<unknown>,
) => {
  const order = await prisma.$transaction(async (tx) => {
    const locked = await lockOrder(tx, orderId);
    await also?.(tx, locked);
    await transition(tx, locked, to, actor);
    return locked;
  }, TX);
  await announce(order, to, actor.userId);
  return view(await prisma.order.findUniqueOrThrow({ where: { id: orderId }, include: orderInclude }));
};

const view = (order: FullOrder) => {
  const { idempotencyKey: _key, payments, items, ...rest } = order;
  return {
    ...rest,
    subtotal: order.subtotal.toFixed(2),
    discountTotal: order.discountTotal.toFixed(2),
    deliveryCharge: order.deliveryCharge.toFixed(2),
    grandTotal: order.grandTotal.toFixed(2),
    paymentStatus: paymentStatusOf(order),
    items: items.map((i) => ({
      ...i,
      unitPrice: i.unitPrice.toFixed(2),
      discount: i.discount.toFixed(2),
      lineTotal: i.unitPrice.mul(i.quantity).sub(i.discount).toFixed(2),
    })),
    payments: payments.map((p) => ({
      id: p.id,
      method: p.method,
      status: p.status,
      amount: p.amount.toFixed(2),
      paidAt: p.paidAt,
    })),
  };
};

/** Loads an order for branch work and checks the member's access to that branch. */
const forStaff = async (auth: IAuthUser, orderId: string, permission: Permission) => {
  const businessId = auth.membership?.businessId;
  const order = businessId
    ? await prisma.order.findFirst({ where: { id: orderId, businessId }, include: orderInclude })
    : null;
  if (!order) throw notFound();
  const { member } = await requireBranchPermission(auth, permission, order.branchId);
  return { order, member, actor: { userId: auth.userId, memberId: member.id } };
};

const forCustomer = async (auth: { userId: string }, orderId: string) => {
  const order = await prisma.order.findFirst({
    where: { id: orderId, customer: { userId: auth.userId } },
    include: orderInclude,
  });
  if (!order) throw notFound();
  return order;
};

/** The owning customer or an authorised member. Everyone else gets 404 or 403. */
const forReader = async (auth: IAuthUser, orderId: string) => {
  const own = await prisma.order.findFirst({
    where: { id: orderId, customer: { userId: auth.userId } },
    include: orderInclude,
  });
  return own ?? (await forStaff(auth, orderId, 'order.process')).order;
};

const list = async (
  auth: IAuthUser,
  query: {
    page: number;
    limit: number;
    branchId?: string | undefined;
    status?: OrderStatus | undefined;
    source?: OrderSource | undefined;
    search?: string | undefined;
  },
) => {
  const where: Prisma.OrderWhereInput = {
    AND: [branchScope(auth, 'order.process'), query.branchId ? { branchId: query.branchId } : {}],
    ...(query.status ? { orderStatus: query.status } : {}),
    ...(query.source ? { source: query.source } : {}),
    ...(query.search ? { orderNumber: { contains: query.search, mode: 'insensitive' } } : {}),
  };
  const [rows, count] = await Promise.all([
    prisma.order.findMany({
      where,
      include: orderInclude,
      orderBy: [{ placedAt: 'desc' }, { id: 'asc' }],
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.order.count({ where }),
  ]);
  return { rows: rows.map(view), count };
};

/** Confirming and rejecting also record who checked the order at the branch. */
const decide = async (
  auth: IAuthUser,
  orderId: string,
  to: 'CONFIRMED' | 'REJECTED',
  reason?: string,
) => {
  const { member, actor } = await forStaff(auth, orderId, 'order.process');
  return move(orderId, to, { ...actor, reason }, (tx) =>
    tx.orderVerification.create({
      data: {
        orderId,
        verificationType: 'DETAILS',
        verifiedById: member.id,
        result: to,
        reason: reason ?? null,
      },
    }),
  );
};

const advance = async (
  auth: IAuthUser,
  orderId: string,
  to: 'PROCESSING' | 'READY_FOR_PICKUP' | 'OUT_FOR_DELIVERY',
) => {
  const { actor } = await forStaff(auth, orderId, 'order.process');
  return move(orderId, to, actor);
};

/** Customers can cancel until the branch confirms. Later only a Manager or Admin can. */
const cancel = async (auth: IAuthUser, orderId: string, reason?: string) => {
  const own = await prisma.order.findFirst({
    where: { id: orderId, customer: { userId: auth.userId } },
  });
  if (own) return cancelAsCustomer(auth.userId, orderId, reason);
  const { actor } = await forStaff(auth, orderId, 'order.cancel');
  if (!reason) throw new AppError(status.BAD_REQUEST, 'Give a reason');
  return move(orderId, 'CANCELLED', { ...actor, reason });
};

const cancelAsCustomer = async (userId: string, orderId: string, reason?: string) => {
  const own = await prisma.order.findFirst({ where: { id: orderId, customer: { userId } } });
  if (!own) throw notFound();
  return move(
    orderId,
    'CANCELLED',
    { userId, reason: reason ?? 'Cancelled by the customer' },
    async (_tx, order) => {
      if (order.orderStatus !== 'PENDING_BRANCH_CONFIRMATION') {
        throw conflict('This order can no longer be cancelled');
      }
    },
  );
};

const requireDelivery = async (_tx: Tx, order: FullOrder) => {
  if (order.fulfillmentType !== 'DELIVERY') throw conflict('This order is for pickup');
};

/** COD may still be unpaid here: the cash is recorded when the courier hands it over. */
const markDelivered = async (auth: IAuthUser, orderId: string) => {
  const { actor } = await forStaff(auth, orderId, 'order.process');
  return move(orderId, 'COMPLETED', actor, requireDelivery);
};

const deliveryFailed = async (auth: IAuthUser, orderId: string, reason: string) => {
  const { actor } = await forStaff(auth, orderId, 'order.process');
  return move(orderId, 'DELIVERY_FAILED', { ...actor, reason }, requireDelivery);
};

/**
 * Gives the customer a new pickup code and ends the old one. The code is shown only in this
 * response: the database keeps a hash, and staff cannot read it.
 */
const issuePickupCode = async (auth: IAuthUser, orderId: string) => {
  const order = await forCustomer(auth, orderId);
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const data = {
    codeHash: await bcrypt.hash(code, 10),
    attempts: 0,
    expiresAt: new Date(Date.now() + PICKUP_CODE_HOURS * 3_600_000),
  };
  await prisma.$transaction(async (tx) => {
    const locked = await lockOrder(tx, order.id);
    if (locked.orderStatus !== 'READY_FOR_PICKUP') throw conflict('The order is not ready yet');
    await tx.pickupVerification.upsert({
      where: { orderId },
      create: { orderId, ...data },
      update: data,
    });
  });
  return { code, expiresAt: data.expiresAt };
};

const verifyPickup = async (auth: IAuthUser, orderId: string, code: string) => {
  const { order, member, actor } = await forStaff(auth, orderId, 'order.process');
  if (order.orderStatus !== 'READY_FOR_PICKUP') throw conflict('The order is not ready for pickup');
  if (paymentStatusOf(order) !== 'PAID') throw conflict('Collect the payment first');
  // Count the attempt before checking it, and keep the count even when the code is wrong.
  const [row] = await prisma.pickupVerification.updateManyAndReturn({
    where: {
      orderId,
      verifiedAt: null,
      expiresAt: { gt: new Date() },
      attempts: { lt: PICKUP_CODE_ATTEMPTS },
    },
    data: { attempts: { increment: 1 } },
  });
  if (!row) throw conflict('No valid code. Ask the customer to get a new one');
  if (!(await bcrypt.compare(code, row.codeHash))) {
    throw new AppError(status.BAD_REQUEST, 'Wrong pickup code');
  }
  return move(orderId, 'COMPLETED', actor, async (tx) => {
    // The hash must still be the one checked above: the customer may have asked for a new code.
    const used = await tx.pickupVerification.updateMany({
      where: { orderId, verifiedAt: null, codeHash: row.codeHash },
      data: { verifiedAt: new Date(), verifiedById: member.id },
    });
    if (!used.count) throw conflict('This code was already used or replaced');
  });
};

const history = async (auth: IAuthUser, orderId: string) => {
  await forReader(auth, orderId);
  return prisma.orderStatusHistory.findMany({
    where: { orderId },
    select: { id: true, oldStatus: true, newStatus: true, reason: true, createdAt: true },
    orderBy: { createdAt: 'asc' },
  });
};

/**
 * Expires orders that nobody confirmed (or paid) in time and gives their stock back. Safe to
 * run twice or on two servers: each order is locked and checked again first.
 */
const expireOverdue = async () => {
  const overdue = { status: 'ACTIVE' as const, expiresAt: { lte: new Date() } };
  const waiting = await prisma.order.findMany({
    where: {
      orderStatus: 'PENDING_BRANCH_CONFIRMATION',
      stockReservations: { some: overdue },
    },
    select: { id: true },
    take: 100,
  });
  let expired = 0;
  for (const { id } of waiting) {
    try {
      const order = await prisma.$transaction(async (tx) => {
        const locked = await lockOrder(tx, id);
        const still = await tx.stockReservation.count({ where: { orderId: id, ...overdue } });
        if (!still || locked.orderStatus !== 'PENDING_BRANCH_CONFIRMATION') return null;
        await transition(tx, locked, 'EXPIRED', { reason: 'Not confirmed in time' });
        return locked;
      }, TX);
      if (!order) continue;
      expired += 1;
      await announce(order, 'EXPIRED');
    } catch (error) {
      console.error(`Could not expire order ${id}:`, error);
    }
  }
  return expired;
};

export const OrderService = {
  TX,
  findByKey,
  createOrder,
  lockOrder,
  view,
  forStaff,
  forCustomer,
  forReader,
  list,
  decide,
  advance,
  cancel,
  cancelAsCustomer,
  markDelivered,
  deliveryFailed,
  issuePickupCode,
  verifyPickup,
  history,
  expireOverdue,
};
