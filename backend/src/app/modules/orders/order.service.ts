import { randomUUID } from 'node:crypto';
import httpStatus from 'http-status';
import { Prisma, type MembershipRole, type OrderStatus } from '../../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma';
import AppError from '../../utils/appError';
import { auditLog } from '../../utils/auditLog';
import type { TCartItemInput, TCreatePosOrderPayload, TOrderListQuery, TPosProductQuery } from './order.validation';

type Actor = { userId: string; memberId: string; role: MembershipRole };
type Tx = Prisma.TransactionClient;
type DbClient = Tx | typeof prisma;
const conflict = (message: string) => new AppError(httpStatus.CONFLICT, message);
const notFound = (message: string) => new AppError(httpStatus.NOT_FOUND, message);

const orderInclude = {
  items: { include: { variant: { include: { product: { select: { id: true, name: true, sku: true } } } } } },
  payments: { include: { events: true, refunds: true }, orderBy: { createdAt: 'asc' as const } },
  statusHistory: { orderBy: [{ createdAt: 'asc' as const }, { id: 'asc' as const }] },
};

const assertBranchAccess = async (db: DbClient, businessId: string, branchId: string, actor: Actor) => {
  const branch = await db.branch.findFirst({ where: { id: branchId, businessId, deletedAt: null }, select: { id: true, status: true } });
  if (!branch) throw notFound('Branch not found');
  if (actor.role === 'ADMIN') return branch;
  if (branch.status !== 'ACTIVE') throw new AppError(httpStatus.FORBIDDEN, 'Branch is not active');
  const now = new Date();
  const [assignment, suspension] = await Promise.all([
    db.branchAssignment.findFirst({ where: { businessId, branchId, businessMemberId: actor.memberId, status: 'ACTIVE', activeFrom: { lte: now }, OR: [{ activeTo: null }, { activeTo: { gt: now } }] }, select: { id: true } }),
    db.membershipSuspension.findFirst({ where: { businessId, businessMemberId: actor.memberId, status: 'ACTIVE', startsAt: { lte: now }, OR: [{ branchId: null }, { branchId }], AND: [{ OR: [{ endsAt: null }, { endsAt: { gt: now } }] }] }, select: { id: true } }),
  ]);
  if (!assignment || suspension) throw new AppError(httpStatus.FORBIDDEN, 'Active, unsuspended branch assignment required');
  return branch;
};

const branchProductWhere = (branchId: string): Prisma.ProductWhereInput => ({
  branchProducts: { some: { branchId, status: 'ACTIVE', isAvailable: true } },
});

const listPosProducts = async (businessId: string, branchId: string, query: TPosProductQuery) => {
  const branch = await prisma.branch.findFirst({ where: { id: branchId, businessId, status: 'ACTIVE', deletedAt: null }, select: { id: true } });
  if (!branch) throw notFound('Active branch not found');
  const where: Prisma.ProductWhereInput = {
    businessId,
    status: 'PUBLISHED',
    deletedAt: null,
    ...branchProductWhere(branchId),
    ...(query.search ? { OR: [
      { name: { contains: query.search, mode: 'insensitive' } },
      { sku: { contains: query.search, mode: 'insensitive' } },
      { slug: { contains: query.search, mode: 'insensitive' } },
      { variants: { some: { barcode: { contains: query.search, mode: 'insensitive' }, status: 'ACTIVE', deletedAt: null } } },
    ] } : {}),
  };
  const [total, products] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      include: {
        branchProducts: { where: { branchId, status: 'ACTIVE', isAvailable: true }, select: { priceOverride: true } },
        variants: { where: { status: 'ACTIVE', deletedAt: null }, include: { inventoryBalances: { where: { branchId } } }, orderBy: { createdAt: 'asc' } },
        images: { orderBy: { sortOrder: 'asc' } },
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
  ]);
  const items = products.flatMap((product) => product.variants.map((variant) => {
    const balance = variant.inventoryBalances[0];
    const priceOverride = product.branchProducts[0]?.priceOverride;
    const price = priceOverride ?? variant.basePrice;
    return {
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      variantId: variant.id,
      variantName: variant.variantName,
      barcode: variant.barcode,
      attributes: variant.attributes,
      images: product.images,
      price,
      quantityAvailable: balance ? Math.max(0, balance.quantityOnHand - balance.quantityReserved - balance.quantityDamaged) : 0,
    };
  }));
  return { items, pagination: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) } };
};

const resolveCart = async (tx: Tx, businessId: string, branchId: string, items: TCartItemInput[]) => {
  const branch = await tx.branch.findFirst({ where: { id: branchId, businessId, status: 'ACTIVE', deletedAt: null }, select: { id: true } });
  if (!branch) throw notFound('Active branch not found');
  const variants = await tx.productVariant.findMany({
    where: {
      id: { in: items.map((item) => item.variantId) },
      businessId,
      status: 'ACTIVE',
      deletedAt: null,
      product: { status: 'PUBLISHED', deletedAt: null, branchProducts: { some: { branchId, status: 'ACTIVE', isAvailable: true } } },
    },
    include: { product: { include: { branchProducts: { where: { branchId, status: 'ACTIVE', isAvailable: true }, select: { priceOverride: true } } } }, inventoryBalances: { where: { branchId } } },
  });
  if (variants.length !== items.length) throw new AppError(httpStatus.BAD_REQUEST, 'Every cart item must be an active variant available at this branch');
  const byId = new Map(variants.map((variant) => [variant.id, variant]));
  return items.map((input) => {
    const variant = byId.get(input.variantId);
    if (!variant) throw new AppError(httpStatus.BAD_REQUEST, 'Cart variant is unavailable');
    const balance = variant.inventoryBalances[0];
    const quantityAvailable = balance ? Math.max(0, balance.quantityOnHand - balance.quantityReserved - balance.quantityDamaged) : 0;
    const price = variant.product.branchProducts[0]?.priceOverride ?? variant.basePrice;
    return { input, variant, price, quantityAvailable, available: quantityAvailable >= input.quantity };
  });
};

const validatePosCart = async (businessId: string, branchId: string, items: TCartItemInput[]) => prisma.$transaction(async (tx) => {
  const resolved = await resolveCart(tx, businessId, branchId, items);
  const cartItems = resolved.map(({ input, variant, price, quantityAvailable, available }) => ({
    variantId: variant.id,
    productName: variant.product.name,
    sku: variant.product.sku,
    variantName: variant.variantName,
    unitPrice: price,
    quantity: input.quantity,
    quantityAvailable,
    available,
    lineTotal: new Prisma.Decimal(price).mul(input.quantity),
  }));
  const totalCents = cartItems.reduce((sum, item) => sum + Math.round(Number(item.lineTotal) * 100), 0);
  return { valid: cartItems.every((item) => item.available), items: cartItems, subtotal: new Prisma.Decimal(totalCents).div(100), discountTotal: new Prisma.Decimal(0), grandTotal: new Prisma.Decimal(totalCents).div(100) };
});

const getPosBarcode = async (businessId: string, branchId: string, barcode: string) => {
  const branch = await prisma.branch.findFirst({ where: { id: branchId, businessId, status: 'ACTIVE', deletedAt: null }, select: { id: true } });
  if (!branch) throw notFound('Active branch not found');
  const variant = await prisma.productVariant.findFirst({
    where: { businessId, barcode, status: 'ACTIVE', deletedAt: null, product: { status: 'PUBLISHED', deletedAt: null, branchProducts: { some: { branchId, status: 'ACTIVE', isAvailable: true } } } },
    include: { product: { include: { branchProducts: { where: { branchId, status: 'ACTIVE', isAvailable: true }, select: { priceOverride: true } } } }, inventoryBalances: { where: { branchId } } },
  });
  if (!variant) throw notFound('Available barcode not found');
  const balance = variant.inventoryBalances[0];
  return {
    productId: variant.productId,
    productName: variant.product.name,
    sku: variant.product.sku,
    variantId: variant.id,
    variantName: variant.variantName,
    barcode: variant.barcode,
    attributes: variant.attributes,
    price: variant.product.branchProducts[0]?.priceOverride ?? variant.basePrice,
    quantityAvailable: balance ? Math.max(0, balance.quantityOnHand - balance.quantityReserved - balance.quantityDamaged) : 0,
  };
};

const recordStatus = (tx: Tx, orderId: string, fromStatus: OrderStatus | null, toStatus: OrderStatus, actor: Actor, reason?: string) => tx.orderStatusHistory.create({
  data: { orderId, fromStatus, toStatus, actorUserId: actor.userId, actorMemberId: actor.memberId, ...(reason ? { reason } : {}) },
});

const createPosOrder = async (businessId: string, actor: Actor, payload: TCreatePosOrderPayload) => {
  await assertBranchAccess(prisma, businessId, payload.branchId, actor);
  const existing = await prisma.order.findUnique({ where: { idempotencyKey: payload.idempotencyKey }, include: orderInclude });
  if (existing) {
    if (existing.businessId === businessId && existing.source === 'POS') return existing;
    throw conflict('Idempotency key has already been used');
  }
  try {
    return await prisma.$transaction(async (tx) => {
      await assertBranchAccess(tx, businessId, payload.branchId, actor);
      const alreadyCreated = await tx.order.findUnique({ where: { idempotencyKey: payload.idempotencyKey }, include: orderInclude });
      if (alreadyCreated) {
        if (alreadyCreated.businessId === businessId && alreadyCreated.source === 'POS') return alreadyCreated;
        throw conflict('Idempotency key has already been used');
      }
      const resolved = await resolveCart(tx, businessId, payload.branchId, payload.items);
      if (resolved.some((item) => !item.available)) throw conflict('Branch does not have enough available stock for every item');
      if (payload.customerId) {
        const customer = await tx.customerProfile.findFirst({ where: { id: payload.customerId, businessId }, select: { id: true } });
        if (!customer) throw new AppError(httpStatus.BAD_REQUEST, 'Customer does not belong to this business');
      }
      const sortedVariantIds = [...payload.items.map((item) => item.variantId)].sort();
      for (const variantId of sortedVariantIds) {
        await tx.inventoryBalance.upsert({ where: { branchId_variantId: { branchId: payload.branchId, variantId } }, create: { branchId: payload.branchId, variantId }, update: {} });
        await tx.$queryRaw`SELECT id FROM inventory_balances WHERE branch_id = ${payload.branchId}::uuid AND variant_id = ${variantId}::uuid FOR UPDATE`;
      }
      const lockedBalances = await tx.inventoryBalance.findMany({ where: { branchId: payload.branchId, variantId: { in: sortedVariantIds } } });
      const balanceByVariant = new Map(lockedBalances.map((balance) => [balance.variantId, balance]));
      for (const item of payload.items) {
        const balance = balanceByVariant.get(item.variantId);
        const available = balance ? balance.quantityOnHand - balance.quantityReserved - balance.quantityDamaged : 0;
        if (available < item.quantity) throw conflict('Branch stock changed; validate the cart and try again');
      }
      const lines = resolved.map(({ input, variant, price }) => ({
        variantId: variant.id,
        productNameSnapshot: variant.product.name,
        skuSnapshot: variant.product.sku,
        variantSnapshot: { variantName: variant.variantName, attributes: variant.attributes ?? null, barcode: variant.barcode },
        unitPrice: price,
        quantity: input.quantity,
        discount: new Prisma.Decimal(0),
      }));
      const subtotalCents = lines.reduce((sum, item) => sum + Math.round(Number(item.unitPrice) * 100) * item.quantity, 0);
      if (!Number.isSafeInteger(subtotalCents)) throw new AppError(httpStatus.BAD_REQUEST, 'Order total is outside the supported amount range');
      const total = new Prisma.Decimal(subtotalCents).div(100);
      const order = await tx.order.create({
        data: {
          businessId,
          orderNumber: `POS-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 8).toUpperCase()}`,
          source: 'POS',
          ...(payload.customerId ? { customerId: payload.customerId } : {}),
          branchId: payload.branchId,
          createdByMemberId: actor.memberId,
          fulfillmentType: 'IN_STORE',
          orderStatus: 'COMPLETED',
          subtotal: total,
          discountTotal: new Prisma.Decimal(0),
          deliveryCharge: new Prisma.Decimal(0),
          grandTotal: total,
          idempotencyKey: payload.idempotencyKey,
          placedAt: new Date(),
          completedAt: new Date(),
          items: { create: lines },
          payments: { create: { businessId, method: 'CASH', status: 'PAID', amount: total, idempotencyKey: `pos:${payload.idempotencyKey}`, collectedByMemberId: actor.memberId, paidAt: new Date() } },
        },
        include: orderInclude,
      });
      await recordStatus(tx, order.id, null, 'COMPLETED', actor, 'POS sale completed');
      for (const item of payload.items) {
        const balance = balanceByVariant.get(item.variantId);
        if (!balance) throw conflict('Branch inventory balance is unavailable');
        await tx.inventoryBalance.update({ where: { id: balance.id }, data: { quantityOnHand: { decrement: item.quantity } } });
        await tx.stockReservation.create({ data: { orderId: order.id, branchId: payload.branchId, variantId: item.variantId, quantity: item.quantity, status: 'CONSUMED', consumedAt: new Date() } });
        await tx.inventoryLedgerEntry.create({ data: { businessId, branchId: payload.branchId, variantId: item.variantId, movementType: 'POS_SALE', quantityDelta: -item.quantity, referenceType: 'Order', referenceId: order.id, actorId: actor.userId } });
      }
      await auditLog(tx, { businessId, branchId: payload.branchId, actorUserId: actor.userId, actorMemberId: actor.memberId, action: 'POS_ORDER_COMPLETED', entityType: 'Order', entityId: order.id, metadata: { orderNumber: order.orderNumber, total: total.toString(), itemCount: lines.length } });
      return tx.order.findUniqueOrThrow({ where: { id: order.id }, include: orderInclude });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const duplicate = await prisma.order.findUnique({ where: { idempotencyKey: payload.idempotencyKey }, include: orderInclude });
      if (duplicate?.businessId === businessId && duplicate.source === 'POS') return duplicate;
      throw conflict('Idempotency key has already been used');
    }
    throw error;
  }
};

const orderWhere = async (businessId: string, actor: Actor, query: TOrderListQuery): Promise<Prisma.OrderWhereInput> => {
  if (actor.role === 'ADMIN') return { businessId, ...(query.status ? { orderStatus: query.status } : {}), ...(query.source ? { source: query.source } : {}), ...(query.branchId ? { branchId: query.branchId } : {}) };
  const now = new Date();
  const assignments = await prisma.branchAssignment.findMany({ where: { businessId, businessMemberId: actor.memberId, status: 'ACTIVE', activeFrom: { lte: now }, OR: [{ activeTo: null }, { activeTo: { gt: now } }], branch: { status: 'ACTIVE', deletedAt: null } }, select: { branchId: true } });
  const suspensions = await prisma.membershipSuspension.findMany({ where: { businessId, businessMemberId: actor.memberId, status: 'ACTIVE', startsAt: { lte: now }, AND: [{ OR: [{ endsAt: null }, { endsAt: { gt: now } }] }] }, select: { branchId: true } });
  const suspended = new Set(suspensions.map((item) => item.branchId));
  const branchIds = assignments.map((item) => item.branchId).filter((id) => !suspended.has(null) && !suspended.has(id));
  if (query.branchId && !branchIds.includes(query.branchId)) throw new AppError(httpStatus.FORBIDDEN, 'Active branch assignment required');
  return { businessId, branchId: query.branchId ?? { in: branchIds }, ...(query.status ? { orderStatus: query.status } : {}), ...(query.source ? { source: query.source } : {}) };
};

const listOrders = async (businessId: string, actor: Actor, query: TOrderListQuery) => {
  const where = await orderWhere(businessId, actor, query);
  const [total, items] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({ where, include: orderInclude, orderBy: [{ placedAt: 'desc' }, { id: 'desc' }], skip: (query.page - 1) * query.limit, take: query.limit }),
  ]);
  return { items, pagination: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) } };
};

const getOrderForUpdate = async (tx: Tx, businessId: string, orderId: string) => {
  const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM orders WHERE id = ${orderId}::uuid AND business_id = ${businessId}::uuid FOR UPDATE`;
  if (!locked.length) throw notFound('Order not found');
  return tx.order.findFirstOrThrow({ where: { id: orderId, businessId }, include: orderInclude });
};

const getOrder = async (businessId: string, orderId: string, actor: Actor) => {
  const order = await prisma.order.findFirst({ where: { id: orderId, businessId }, include: orderInclude });
  if (!order) throw notFound('Order not found');
  await assertBranchAccess(prisma, businessId, order.branchId, actor);
  return order;
};

const releaseActiveReservations = async (tx: Tx, orderId: string, actor: Actor) => {
  const reservations = await tx.stockReservation.findMany({ where: { orderId, status: 'ACTIVE' } });
  for (const reservation of reservations) {
    await tx.inventoryBalance.update({ where: { branchId_variantId: { branchId: reservation.branchId, variantId: reservation.variantId } }, data: { quantityReserved: { decrement: reservation.quantity } } });
    await tx.stockReservation.update({ where: { id: reservation.id }, data: { status: 'RELEASED', releasedAt: new Date() } });
    await tx.inventoryLedgerEntry.create({ data: { businessId: (await tx.order.findUniqueOrThrow({ where: { id: orderId }, select: { businessId: true } })).businessId, branchId: reservation.branchId, variantId: reservation.variantId, movementType: 'RESERVATION_RELEASE', quantityDelta: 0, referenceType: 'Order', referenceId: orderId, actorId: actor.userId } });
  }
};

const consumeActiveReservations = async (tx: Tx, orderId: string, actor: Actor) => {
  const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, select: { businessId: true } });
  const reservations = await tx.stockReservation.findMany({ where: { orderId, status: 'ACTIVE' }, orderBy: [{ variantId: 'asc' }, { id: 'asc' }] });
  for (const reservation of reservations) {
    await tx.inventoryBalance.update({
      where: { branchId_variantId: { branchId: reservation.branchId, variantId: reservation.variantId } },
      data: { quantityOnHand: { decrement: reservation.quantity }, quantityReserved: { decrement: reservation.quantity } },
    });
    await tx.stockReservation.update({ where: { id: reservation.id }, data: { status: 'CONSUMED', consumedAt: new Date() } });
    await tx.inventoryLedgerEntry.create({ data: { businessId: order.businessId, branchId: reservation.branchId, variantId: reservation.variantId, movementType: 'ORDER_RESERVATION', quantityDelta: -reservation.quantity, referenceType: 'Order', referenceId: orderId, actorId: actor.userId } });
  }
};

const transitionOrder = async (businessId: string, orderId: string, actor: Actor, status: OrderStatus, reason?: string) => prisma.$transaction(async (tx) => {
  const order = await getOrderForUpdate(tx, businessId, orderId);
  await assertBranchAccess(tx, businessId, order.branchId, actor);
  const valid: Partial<Record<OrderStatus, OrderStatus[]>> = {
    PENDING_BRANCH_CONFIRMATION: ['CONFIRMED', 'REJECTED', 'CANCELLED'],
    CONFIRMED: ['PROCESSING', 'CANCELLED'],
    PROCESSING: ['READY_FOR_PICKUP', 'OUT_FOR_DELIVERY', 'COMPLETED'],
    READY_FOR_PICKUP: ['COMPLETED'],
    OUT_FOR_DELIVERY: ['COMPLETED', 'DELIVERY_FAILED'],
  };
  if (!valid[order.orderStatus]?.includes(status)) throw conflict(`Order cannot move from ${order.orderStatus} to ${status}`);
  if ((status === 'REJECTED' || status === 'CANCELLED' || status === 'DELIVERY_FAILED') && !reason?.trim()) throw new AppError(httpStatus.BAD_REQUEST, 'A reason is required for this order transition');
  if (status === 'READY_FOR_PICKUP' && order.fulfillmentType !== 'PICKUP') throw conflict('Only pickup orders can be marked ready for pickup');
  if (status === 'OUT_FOR_DELIVERY' && order.fulfillmentType !== 'DELIVERY') throw conflict('Only delivery orders can be marked out for delivery');
  if (status === 'REJECTED' || status === 'CANCELLED' || status === 'DELIVERY_FAILED') await releaseActiveReservations(tx, order.id, actor);
  if (status === 'COMPLETED') await consumeActiveReservations(tx, order.id, actor);
  if (status === 'CANCELLED' || status === 'REJECTED') {
    const paidPayment = order.payments.find((payment) => payment.status === 'PAID');
    if (paidPayment) {
      await tx.payment.update({ where: { id: paidPayment.id }, data: { status: 'REFUND_PENDING' } });
      await tx.refund.create({ data: { businessId, orderId, paymentId: paidPayment.id, amount: paidPayment.amount, reason: reason ?? `Order ${status.toLowerCase()}` } });
    }
  }
  const updated = await tx.order.update({ where: { id: orderId }, data: { orderStatus: status, ...(status === 'COMPLETED' ? { completedAt: new Date() } : {}) }, include: orderInclude });
  await recordStatus(tx, orderId, order.orderStatus, status, actor, reason);
  await auditLog(tx, { businessId, branchId: order.branchId, actorUserId: actor.userId, actorMemberId: actor.memberId, action: `ORDER_${status}`, entityType: 'Order', entityId: orderId, ...(reason ? { metadata: { reason } } : {}) });
  return tx.order.findUniqueOrThrow({ where: { id: updated.id }, include: orderInclude });
});

const posSummary = async (businessId: string, branchId: string, actor: Actor, dateInput?: string) => {
  await assertBranchAccess(prisma, businessId, branchId, actor);
  const date = dateInput ? new Date(dateInput) : new Date();
  if (Number.isNaN(date.getTime())) throw new AppError(httpStatus.BAD_REQUEST, 'Date must be a valid ISO date');
  const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  const where = { businessId, branchId, source: 'POS' as const, orderStatus: 'COMPLETED' as const, placedAt: { gte: start, lt: end } };
  const [count, aggregate, payments] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.aggregate({ where, _sum: { grandTotal: true } }),
    prisma.payment.groupBy({ by: ['method', 'status'], where: { businessId, order: { branchId, source: 'POS', placedAt: { gte: start, lt: end } } }, _sum: { amount: true }, _count: { id: true } }),
  ]);
  return { date: start.toISOString().slice(0, 10), branchId, completedSales: count, grossSales: aggregate._sum.grandTotal ?? new Prisma.Decimal(0), payments };
};

export const OrderService = { listPosProducts, getPosBarcode, validatePosCart, createPosOrder, listOrders, getOrder, transitionOrder, posSummary };
