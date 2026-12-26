import status from 'http-status';
import type z from 'zod';
import { invalidateCatalog } from '../../lib/cache';
import { prisma } from '../../lib/prisma';
import type { Prisma } from '../../../generated/prisma/client';
import { type IAuthUser, requireMember } from '../../middlewares/auth';
import AppError from '../../utils/appError';
import { auditLog } from '../../utils/auditLog';
import { CustomerService } from '../customers/customer.service';
import { NotificationService } from '../notifications/notification.service';
import { releaseReservation, restock } from './return.stock';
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

/** The customer's own orders with what they can still do with each one. */
const myOrders = async (userId: string) => {
  const customer = await CustomerService.ownProfile(userId);
  const business = await prisma.business.findUniqueOrThrow({ where: { id: customer.businessId } });
  const orders = await prisma.order.findMany({
    where: { customerId: customer.id },
    include: { items: true },
    orderBy: { placedAt: 'desc' },
    take: 50,
  });
  const requests = await prisma.returnRequest.findMany({
    where: { customerId: customer.id },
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
      canCancel: order.orderStatus === 'PENDING_BRANCH_CONFIRMATION',
      canReturn:
        order.orderStatus === 'COMPLETED' &&
        withinWindow(order.completedAt, returnDays(business.settings)) &&
        items.some((i) => i.returnable > 0),
    };
  });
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
    await audit(tx, { userId }, 'ORDER_CANCELLED', 'Order', order);
  });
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

/** Staff see authorized businesses/branches; customers see their own requests. */
const scope = async (auth: IAuthUser) => {
  const scopes: Prisma.ReturnRequestWhereInput[] = auth.memberships.map((member) => ({
    businessId: member.businessId,
    ...(member.role === 'STAFF' ? { branchId: { in: member.branchIds } } : {}),
  }));
  const customer = await prisma.customerProfile.findFirst({
    where: { userId: auth.userId },
    select: { id: true },
  });
  if (customer) scopes.push({ customerId: customer.id });
  if (scopes.length === 0) return { id: '00000000-0000-4000-8000-000000000000' };
  return { OR: scopes };
};

const list = async (auth: IAuthUser) => {
  const rows = await prisma.returnRequest.findMany({
    where: await scope(auth),
    include: { items: true },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  const orders = await prisma.order.findMany({
    where: {
      id: { in: rows.map((r) => r.orderId) },
      businessId: { in: [...new Set(rows.map((row) => row.businessId))] },
    },
    include: { items: true },
  });
  return rows.map((r) => {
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
    await tx.refund.create({
      data: {
        businessId: order.businessId,
        orderId: order.id,
        returnRequestId: id,
        amount: amount.toFixed(2),
        reason: row.reason,
      },
    });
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
const listRefunds = async (auth: IAuthUser) => {
  const businessIds = auth.memberships
    .filter((membership) => membership.role === 'ADMIN')
    .map((membership) => membership.businessId);
  if (businessIds.length === 0) throw new AppError(status.FORBIDDEN, 'Not allowed');
  const rows = await prisma.refund.findMany({
    where: { businessId: { in: businessIds } },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  const orders = await prisma.order.findMany({
    where: {
      id: { in: rows.map((row) => row.orderId) },
      businessId: { in: businessIds },
    },
  });
  return rows.map((r) => ({
    ...r,
    amount: r.amount.toFixed(2),
    orderNumber: orders.find((o) => o.id === r.orderId)?.orderNumber,
  }));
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
    select: { businessId: true },
  });
  if (!refund) throw notFound('Refund');
  const member = requireMember(auth, ['ADMIN'], refund.businessId);
  await prisma.$transaction(async (tx) => {
    const won = await tx.refund.updateMany({
      where: { id, businessId: refund.businessId, status: from },
      data: { status: to, authorizedBy: member.id },
    });
    if (!won.count) throw conflict(`Refund is not ${from.toLowerCase()}`);
    await audit(tx, { userId: auth.userId, memberId: member.id }, `REFUND_${to}`, 'Refund', {
      businessId: refund.businessId,
      id,
    });
  });
};

export const ReturnService = {
  myOrders,
  cancelOrder,
  create,
  list,
  get,
  inspect,
  approve,
  reject,
  complete,
  listRefunds,
  moveRefund,
};
