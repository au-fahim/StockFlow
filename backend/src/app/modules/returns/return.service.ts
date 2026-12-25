import status from 'http-status';
import type z from 'zod';
import { prisma } from '../../lib/prisma';
import { Prisma } from '../../../generated/prisma/client';
import { type IAuthUser, requireMember } from '../../middlewares/auth';
import AppError from '../../utils/appError';
import { auditLog } from '../../utils/auditLog';
import { CustomerService } from '../customers/customer.service';
import { InventoryService } from '../inventory/inventory.service';
import { NotificationService } from '../notifications/notification.service';
import { OrderService } from '../orders/order.service';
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
  // Status, stock, payment and audit are handled by the order service.
  const order = await OrderService.cancelAsCustomer(userId, orderId);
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

/** Staff see their branches; customers see their own requests. */
const scope = async (auth: IAuthUser) => {
  const member = auth.membership;
  if (!member) return { customerId: (await CustomerService.ownProfile(auth.userId)).id };
  return {
    businessId: member.businessId,
    ...(member.role === 'ADMIN' ? {} : { branchId: { in: member.branchIds } }),
  };
};

const list = async (auth: IAuthUser) => {
  const rows = await prisma.returnRequest.findMany({
    where: await scope(auth),
    include: { items: true },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  const orders = await prisma.order.findMany({
    where: { id: { in: rows.map((r) => r.orderId) } },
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
  const row = await prisma.returnRequest.findUnique({ where: { id }, include: { items: true } });
  if (!row || row.businessId !== auth.membership?.businessId) throw notFound('Return');
  const member = requireMember(auth, [...roles], row.branchId);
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
      where: { id, status: 'REQUESTED' },
      data: { status: 'INSPECTED', inspectedBy: member.id },
    });
    if (!won.count) throw conflict('This return was already inspected');
    for (const item of row.items) {
      await tx.returnItem.update({
        where: { id: item.id },
        data: { condition: conditions.get(item.orderItemId) ?? null },
      });
    }
    await audit(tx, { userId: auth.userId, memberId: member.id }, 'RETURN_INSPECTED', 'ReturnRequest', row);
  });
};

/** Stock comes back only here, after inspection. A pending refund is opened. */
const approve = async (auth: IAuthUser, id: string) => {
  const { row, member } = await forStaff(auth, id, ['ADMIN', 'MANAGER']);
  const order = await prisma.order.findUniqueOrThrow({
    where: { id: row.orderId },
    include: { items: true },
  });
  const net = (i: (typeof order.items)[number]) => i.unitPrice.mul(i.quantity).sub(i.discount);
  const netTotal = order.items.reduce((sum, i) => sum.add(net(i)), new Prisma.Decimal(0));
  // Offers belong to a line; an order discount is shared over all lines. Delivery is not refunded.
  const paidRatio = netTotal.isZero()
    ? netTotal
    : order.grandTotal.sub(order.deliveryCharge).div(netTotal);
  await prisma.$transaction(async (tx) => {
    const won = await tx.returnRequest.updateMany({
      where: { id, status: 'INSPECTED' },
      data: { status: 'APPROVED', decidedBy: member.id },
    });
    if (!won.count) throw conflict('Inspect the return first');
    let amount = new Prisma.Decimal(0);
    const items = await tx.returnItem.findMany({ where: { returnRequestId: id } });
    for (const item of items) {
      const line = order.items.find((i) => i.id === item.orderItemId);
      if (!line || !item.condition) throw conflict('Return item is incomplete');
      amount = amount.add(net(line).mul(paidRatio).mul(item.quantity).div(line.quantity));
      await InventoryService.receive(
        tx,
        {
          businessId: order.businessId,
          branchId: order.branchId,
          referenceType: 'ReturnRequest',
          referenceId: id,
          actorMemberId: member.id,
          reason: row.reason,
        },
        [{ variantId: line.variantId, quantity: item.quantity }],
        'RETURN',
        item.condition,
      );
    }
    // Lock the payment, so two returns at once cannot refund more than was paid.
    await tx.$queryRaw`SELECT 1 FROM "payments" WHERE "order_id" = ${order.id}::uuid FOR UPDATE`;
    const payment = await tx.payment.findFirst({ where: { orderId: order.id, status: 'PAID' } });
    // Nothing was paid (for example COD that is still due): there is nothing to refund.
    let refundable = new Prisma.Decimal(0);
    if (payment) {
      const earlier = await tx.refund.aggregate({
        where: { paymentId: payment.id, status: { notIn: ['REJECTED', 'FAILED'] } },
        _sum: { amount: true },
      });
      const left = payment.amount.sub(earlier._sum.amount ?? 0);
      refundable = Prisma.Decimal.min(amount.toDecimalPlaces(2), left);
    }
    if (payment && refundable.gt(0)) {
      await tx.refund.create({
        data: {
          businessId: order.businessId,
          orderId: order.id,
          returnRequestId: id,
          paymentId: payment.id,
          amount: refundable,
          reason: row.reason,
        },
      });
    }
    await audit(tx, { userId: auth.userId, memberId: member.id }, 'RETURN_APPROVED', 'ReturnRequest', row);
  });
  await InventoryService.stockChanged(
    order.businessId,
    order.branchId,
    order.items.map((i) => i.variantId),
  );
  await tellCustomer(row, 'Return approved', `Your return for order ${order.orderNumber} was approved`);
};

const reject = async (auth: IAuthUser, id: string, note: string) => {
  const { row, member } = await forStaff(auth, id, ['ADMIN', 'MANAGER']);
  await prisma.$transaction(async (tx) => {
    const won = await tx.returnRequest.updateMany({
      where: { id, status: { in: ['REQUESTED', 'INSPECTED'] } },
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
      where: { id, status: 'APPROVED' },
      data: { status: 'COMPLETED' },
    });
    if (!won.count) throw conflict('Only an approved return can be completed');
    await audit(tx, { userId: auth.userId, memberId: member.id }, 'RETURN_COMPLETED', 'ReturnRequest', row);
  });
};

/* Refunds: business-wide, so Admins only. */
const listRefunds = async (auth: IAuthUser) => {
  const member = requireMember(auth, ['ADMIN']);
  const rows = await prisma.refund.findMany({
    where: { businessId: member.businessId },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  const orders = await prisma.order.findMany({ where: { id: { in: rows.map((r) => r.orderId) } } });
  return rows.map((r) => ({
    ...r,
    amount: r.amount.toFixed(2),
    orderNumber: orders.find((o) => o.id === r.orderId)?.orderNumber,
  }));
};

/** Keeps the payment in step with its refunds. */
const settlePayment = async (tx: Prisma.TransactionClient, refundId: string, to: string) => {
  const { paymentId } = await tx.refund.findUniqueOrThrow({ where: { id: refundId } });
  if (!paymentId || to === 'APPROVED') return;
  await tx.$queryRaw`SELECT 1 FROM "payments" WHERE "id" = ${paymentId}::uuid FOR UPDATE`;
  const payment = await tx.payment.findUniqueOrThrow({
    where: { id: paymentId },
    include: { refunds: { where: { status: 'COMPLETED' } } },
  });
  if (to === 'REJECTED') {
    await tx.payment.updateMany({
      where: { id: paymentId, status: 'REFUND_PENDING' },
      data: { status: 'PAID' },
    });
    return;
  }
  const refunded = payment.refunds.reduce((sum, r) => sum.add(r.amount), new Prisma.Decimal(0));
  if (refunded.gte(payment.amount)) {
    await tx.payment.update({ where: { id: paymentId }, data: { status: 'REFUNDED' } });
  }
};

const moveRefund = async (
  auth: IAuthUser,
  id: string,
  from: 'PENDING' | 'APPROVED',
  to: 'APPROVED' | 'REJECTED' | 'COMPLETED',
) => {
  const member = requireMember(auth, ['ADMIN']);
  await prisma.$transaction(async (tx) => {
    const won = await tx.refund.updateMany({
      where: { id, businessId: member.businessId, status: from },
      data: { status: to, authorizedBy: member.id },
    });
    if (!won.count) throw conflict(`Refund is not ${from.toLowerCase()}`);
    await settlePayment(tx, id, to);
    await audit(tx, { userId: auth.userId, memberId: member.id }, `REFUND_${to}`, 'Refund', {
      businessId: member.businessId,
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
