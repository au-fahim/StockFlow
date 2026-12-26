import httpStatus from 'http-status';
import type { MembershipRole, Prisma } from '../../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma';
import AppError from '../../utils/appError';
import { auditLog } from '../../utils/auditLog';
import { removeUndefined } from '../../utils/removeUndefined';
import type {
  TGoodsReceiptListQuery,
  TPurchaseOrderListQuery,
  TPurchaseOrderPayload,
  TPurchaseOrderUpdatePayload,
  TSubmitGoodsReceiptPayload,
  TSupplierListQuery,
  TSupplierPayload,
  TSupplierUpdatePayload,
} from './procurement.validation';

type Actor = { userId: string; memberId: string; role: MembershipRole };
type Tx = Prisma.TransactionClient;
type DbClient = Tx | typeof prisma;
const notFound = (message: string) => new AppError(httpStatus.NOT_FOUND, message);
const conflict = (message: string) => new AppError(httpStatus.CONFLICT, message);

const assertBranchAccess = async (tx: DbClient, businessId: string, branchId: string, actor: Actor) => {
  const branch = await tx.branch.findFirst({ where: { id: branchId, businessId, deletedAt: null }, select: { id: true, status: true } });
  if (!branch) throw notFound('Branch not found');
  if (actor.role === 'ADMIN') return;
  if (branch.status !== 'ACTIVE') throw new AppError(httpStatus.FORBIDDEN, 'Branch is not active');
  const now = new Date();
  const [assignment, suspension] = await Promise.all([
    tx.branchAssignment.findFirst({ where: { businessId, branchId, businessMemberId: actor.memberId, status: 'ACTIVE', activeFrom: { lte: now }, OR: [{ activeTo: null }, { activeTo: { gt: now } }] }, select: { id: true } }),
    tx.membershipSuspension.findFirst({ where: { businessId, businessMemberId: actor.memberId, status: 'ACTIVE', startsAt: { lte: now }, OR: [{ branchId: null }, { branchId }], AND: [{ OR: [{ endsAt: null }, { endsAt: { gt: now } }] }] }, select: { id: true } }),
  ]);
  if (!assignment || suspension) throw new AppError(httpStatus.FORBIDDEN, 'Active, unsuspended branch assignment required');
};

const activeBusinessBranch = async (tx: DbClient, businessId: string, branchId: string) => {
  const branch = await tx.branch.findFirst({ where: { id: branchId, businessId, status: 'ACTIVE', deletedAt: null }, select: { id: true } });
  if (!branch) throw notFound('Active destination branch not found');
};

const supplierSelect = { id: true, businessId: true, name: true, contactName: true, email: true, phone: true, address: true, notes: true, status: true, createdAt: true, updatedAt: true } as const;

const listSuppliers = async (businessId: string, query: TSupplierListQuery) => {
  const where: Prisma.SupplierWhereInput = {
    businessId,
    ...(query.status ? { status: query.status } : {}),
    ...(query.search ? { OR: [
      { name: { contains: query.search, mode: 'insensitive' } },
      { contactName: { contains: query.search, mode: 'insensitive' } },
      { email: { contains: query.search, mode: 'insensitive' } },
    ] } : {}),
  };
  const [total, items] = await Promise.all([
    prisma.supplier.count({ where }),
    prisma.supplier.findMany({ where, select: supplierSelect, orderBy: [{ name: 'asc' }, { id: 'asc' }], skip: (query.page - 1) * query.limit, take: query.limit }),
  ]);
  return { items, pagination: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) } };
};

const getSupplier = async (businessId: string, supplierId: string) => {
  const supplier = await prisma.supplier.findFirst({ where: { id: supplierId, businessId }, select: supplierSelect });
  if (!supplier) throw notFound('Supplier not found');
  return supplier;
};

const createSupplier = async (businessId: string, actor: Actor, payload: TSupplierPayload) => prisma.$transaction(async (tx) => {
  const supplier = await tx.supplier.create({ data: { businessId, ...removeUndefined(payload) }, select: supplierSelect });
  await auditLog(tx, { businessId, actorUserId: actor.userId, actorMemberId: actor.memberId, action: 'SUPPLIER_CREATED', entityType: 'Supplier', entityId: supplier.id });
  return supplier;
});

const updateSupplier = async (businessId: string, supplierId: string, actor: Actor, payload: TSupplierUpdatePayload) => prisma.$transaction(async (tx) => {
  const existing = await tx.supplier.findFirst({ where: { id: supplierId, businessId }, select: { id: true } });
  if (!existing) throw notFound('Supplier not found');
  const supplier = await tx.supplier.update({ where: { id: supplierId }, data: removeUndefined(payload), select: supplierSelect });
  await auditLog(tx, { businessId, actorUserId: actor.userId, actorMemberId: actor.memberId, action: 'SUPPLIER_UPDATED', entityType: 'Supplier', entityId: supplier.id, metadata: { updatedFields: Object.keys(payload) } });
  return supplier;
});

const deactivateSupplier = async (businessId: string, supplierId: string, actor: Actor) => prisma.$transaction(async (tx) => {
  const supplier = await tx.supplier.findFirst({ where: { id: supplierId, businessId } });
  if (!supplier) throw notFound('Supplier not found');
  if (supplier.status === 'INACTIVE') throw conflict('Supplier is already inactive');
  const updated = await tx.supplier.update({ where: { id: supplierId }, data: { status: 'INACTIVE' }, select: supplierSelect });
  await auditLog(tx, { businessId, actorUserId: actor.userId, actorMemberId: actor.memberId, action: 'SUPPLIER_DEACTIVATED', entityType: 'Supplier', entityId: supplierId });
  return updated;
});

const purchaseOrderInclude = { supplier: { select: supplierSelect }, destinationBranch: { select: { id: true, name: true, code: true } }, items: { include: { variant: { include: { product: { select: { id: true, name: true, sku: true } } } } } }, goodsReceipts: { select: { id: true, status: true, createdAt: true, approvedAt: true } } } satisfies Prisma.PurchaseOrderInclude;

const validatePurchaseOrder = async (tx: Tx, businessId: string, payload: TPurchaseOrderPayload) => {
  const [supplier, branch, variants] = await Promise.all([
    tx.supplier.findFirst({ where: { id: payload.supplierId, businessId, status: 'ACTIVE' }, select: { id: true } }),
    tx.branch.findFirst({ where: { id: payload.destinationBranchId, businessId, status: 'ACTIVE', deletedAt: null }, select: { id: true } }),
    tx.productVariant.findMany({ where: { id: { in: payload.items.map((item) => item.variantId) }, businessId, status: 'ACTIVE', deletedAt: null, product: { businessId, status: 'PUBLISHED', deletedAt: null } }, select: { id: true } }),
  ]);
  if (!supplier) throw new AppError(httpStatus.BAD_REQUEST, 'An active supplier in this business is required');
  if (!branch) throw new AppError(httpStatus.BAD_REQUEST, 'An active destination branch in this business is required');
  if (variants.length !== payload.items.length) throw new AppError(httpStatus.BAD_REQUEST, 'Every purchase order item must use an active product variant in this business');
};

const createPurchaseOrder = async (businessId: string, actor: Actor, payload: TPurchaseOrderPayload) => prisma.$transaction(async (tx) => {
  await validatePurchaseOrder(tx, businessId, payload);
  const order = await tx.purchaseOrder.create({
    data: { businessId, supplierId: payload.supplierId, destinationBranchId: payload.destinationBranchId, createdByMemberId: actor.memberId, notes: payload.notes ?? null, items: { create: payload.items } },
    include: purchaseOrderInclude,
  });
  await auditLog(tx, { businessId, branchId: order.destinationBranchId, actorUserId: actor.userId, actorMemberId: actor.memberId, action: 'PURCHASE_ORDER_CREATED', entityType: 'PurchaseOrder', entityId: order.id, metadata: { supplierId: order.supplierId, itemCount: order.items.length } });
  return order;
});

const getPurchaseOrderForUpdate = async (tx: Tx, businessId: string, purchaseOrderId: string) => {
  const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM purchase_orders WHERE id = ${purchaseOrderId}::uuid AND business_id = ${businessId}::uuid FOR UPDATE`;
  if (!locked.length) throw notFound('Purchase order not found');
  return tx.purchaseOrder.findFirstOrThrow({ where: { id: purchaseOrderId, businessId }, include: purchaseOrderInclude });
};

const purchaseOrderWhere = async (businessId: string, actor: Actor, query: TPurchaseOrderListQuery): Promise<Prisma.PurchaseOrderWhereInput> => {
  if (actor.role === 'ADMIN') return { businessId, ...(query.status ? { status: query.status } : {}), ...(query.branchId ? { destinationBranchId: query.branchId } : {}), ...(query.supplierId ? { supplierId: query.supplierId } : {}) };
  if (query.branchId) await assertBranchAccess(prisma, businessId, query.branchId, actor);
  const now = new Date();
  const assignments = await prisma.branchAssignment.findMany({ where: { businessId, businessMemberId: actor.memberId, status: 'ACTIVE', activeFrom: { lte: now }, OR: [{ activeTo: null }, { activeTo: { gt: now } }], branch: { status: 'ACTIVE', deletedAt: null } }, select: { branchId: true } });
  const suspensions = await prisma.membershipSuspension.findMany({ where: { businessId, businessMemberId: actor.memberId, status: 'ACTIVE', startsAt: { lte: now }, AND: [{ OR: [{ endsAt: null }, { endsAt: { gt: now } }] }] }, select: { branchId: true } });
  const suspended = new Set(suspensions.map((item) => item.branchId));
  const branchIds = assignments.map((item) => item.branchId).filter((id) => !suspended.has(null) && !suspended.has(id));
  if (query.branchId && !branchIds.includes(query.branchId)) throw new AppError(httpStatus.FORBIDDEN, 'Active branch assignment required');
  return { businessId, destinationBranchId: query.branchId ?? { in: branchIds }, ...(query.status ? { status: query.status } : {}), ...(query.supplierId ? { supplierId: query.supplierId } : {}) };
};

const listPurchaseOrders = async (businessId: string, actor: Actor, query: TPurchaseOrderListQuery) => {
  const where = await purchaseOrderWhere(businessId, actor, query);
  const [total, items] = await Promise.all([
    prisma.purchaseOrder.count({ where }),
    prisma.purchaseOrder.findMany({ where, include: purchaseOrderInclude, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (query.page - 1) * query.limit, take: query.limit }),
  ]);
  return { items, pagination: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) } };
};

const getPurchaseOrder = async (businessId: string, purchaseOrderId: string, actor: Actor) => {
  const order = await prisma.purchaseOrder.findFirst({ where: { id: purchaseOrderId, businessId }, include: purchaseOrderInclude });
  if (!order) throw notFound('Purchase order not found');
  await assertBranchAccess(prisma, businessId, order.destinationBranchId, actor);
  return order;
};

const updatePurchaseOrder = async (businessId: string, purchaseOrderId: string, actor: Actor, payload: TPurchaseOrderUpdatePayload) => prisma.$transaction(async (tx) => {
  const existing = await getPurchaseOrderForUpdate(tx, businessId, purchaseOrderId);
  if (existing.status !== 'DRAFT') throw conflict('Only draft purchase orders can be updated');
  const completePayload: TPurchaseOrderPayload = {
    supplierId: payload.supplierId ?? existing.supplierId,
    destinationBranchId: payload.destinationBranchId ?? existing.destinationBranchId,
    notes: payload.notes === undefined ? existing.notes : payload.notes,
    items: payload.items ?? existing.items.map((item) => ({ variantId: item.variantId, quantity: item.quantity, unitCost: Number(item.unitCost) })),
  };
  await validatePurchaseOrder(tx, businessId, completePayload);
  if (payload.items) await tx.purchaseOrderItem.deleteMany({ where: { purchaseOrderId } });
  const order = await tx.purchaseOrder.update({
    where: { id: purchaseOrderId },
    data: {
      supplierId: completePayload.supplierId,
      destinationBranchId: completePayload.destinationBranchId,
      notes: completePayload.notes ?? null,
      ...(payload.items ? { items: { create: completePayload.items } } : {}),
    },
    include: purchaseOrderInclude,
  });
  await auditLog(tx, { businessId, branchId: order.destinationBranchId, actorUserId: actor.userId, actorMemberId: actor.memberId, action: 'PURCHASE_ORDER_UPDATED', entityType: 'PurchaseOrder', entityId: order.id, metadata: { itemCount: order.items.length } });
  return order;
});

const approvePurchaseOrder = async (businessId: string, purchaseOrderId: string, actor: Actor) => prisma.$transaction(async (tx) => {
  const order = await getPurchaseOrderForUpdate(tx, businessId, purchaseOrderId);
  if (order.status !== 'DRAFT') throw conflict('Only draft purchase orders can be approved');
  if (order.supplier.status !== 'ACTIVE') throw conflict('An inactive supplier cannot be approved for purchase');
  const updated = await tx.purchaseOrder.update({ where: { id: purchaseOrderId }, data: { status: 'APPROVED', approvedByMemberId: actor.memberId, approvedAt: new Date() }, include: purchaseOrderInclude });
  await auditLog(tx, { businessId, branchId: order.destinationBranchId, actorUserId: actor.userId, actorMemberId: actor.memberId, action: 'PURCHASE_ORDER_APPROVED', entityType: 'PurchaseOrder', entityId: order.id });
  return updated;
});

const cancelPurchaseOrder = async (businessId: string, purchaseOrderId: string, actor: Actor) => prisma.$transaction(async (tx) => {
  const order = await getPurchaseOrderForUpdate(tx, businessId, purchaseOrderId);
  if (!['DRAFT', 'APPROVED'].includes(order.status)) throw conflict('Purchase order can no longer be cancelled');
  if (order.goodsReceipts.length) throw conflict('A purchase order with a goods receipt cannot be cancelled');
  const updated = await tx.purchaseOrder.update({ where: { id: purchaseOrderId }, data: { status: 'CANCELLED' }, include: purchaseOrderInclude });
  await auditLog(tx, { businessId, branchId: order.destinationBranchId, actorUserId: actor.userId, actorMemberId: actor.memberId, action: 'PURCHASE_ORDER_CANCELLED', entityType: 'PurchaseOrder', entityId: order.id });
  return updated;
});

const goodsReceiptInclude = {
  items: {
    include: {
      variant: { include: { product: { select: { id: true, name: true, sku: true } } } },
      purchaseOrderItem: true,
    },
  },
  purchaseOrder: { select: { id: true, status: true, supplierId: true, destinationBranchId: true } },
  branch: { select: { id: true, name: true, code: true } },
} satisfies Prisma.GoodsReceiptInclude;

const listGoodsReceipts = async (businessId: string, actor: Actor, query: TGoodsReceiptListQuery) => {
  let branchId: string | { in: string[] } | undefined = query.branchId;
  if (actor.role !== 'ADMIN') {
    const now = new Date();
    const [assignments, suspensions] = await Promise.all([
      prisma.branchAssignment.findMany({ where: { businessId, businessMemberId: actor.memberId, status: 'ACTIVE', activeFrom: { lte: now }, OR: [{ activeTo: null }, { activeTo: { gt: now } }], branch: { status: 'ACTIVE', deletedAt: null } }, select: { branchId: true } }),
      prisma.membershipSuspension.findMany({ where: { businessId, businessMemberId: actor.memberId, status: 'ACTIVE', startsAt: { lte: now }, AND: [{ OR: [{ endsAt: null }, { endsAt: { gt: now } }] }] }, select: { branchId: true } }),
    ]);
    const suspended = new Set(suspensions.map((item) => item.branchId));
    const ids = assignments.map((item) => item.branchId).filter((id) => !suspended.has(null) && !suspended.has(id));
    if (query.branchId && !ids.includes(query.branchId)) throw new AppError(httpStatus.FORBIDDEN, 'Active branch assignment required');
    branchId = query.branchId ?? { in: ids };
  }
  const where: Prisma.GoodsReceiptWhereInput = { businessId, ...(branchId ? { branchId } : {}), ...(query.status ? { status: query.status } : {}), ...(query.purchaseOrderId ? { purchaseOrderId: query.purchaseOrderId } : {}) };
  const [total, items] = await Promise.all([
    prisma.goodsReceipt.count({ where }),
    prisma.goodsReceipt.findMany({ where, include: goodsReceiptInclude, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (query.page - 1) * query.limit, take: query.limit }),
  ]);
  return { items, pagination: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) } };
};

const getGoodsReceiptForUpdate = async (tx: Tx, businessId: string, receiptId: string) => {
  const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM goods_receipts WHERE id = ${receiptId}::uuid AND business_id = ${businessId}::uuid FOR UPDATE`;
  if (!locked.length) throw notFound('Goods receipt not found');
  return tx.goodsReceipt.findFirstOrThrow({ where: { id: receiptId, businessId }, include: goodsReceiptInclude });
};

const getGoodsReceipt = async (businessId: string, receiptId: string, actor: Actor) => {
  const receipt = await prisma.goodsReceipt.findFirst({ where: { id: receiptId, businessId }, include: goodsReceiptInclude });
  if (!receipt) throw notFound('Goods receipt not found');
  await assertBranchAccess(prisma, businessId, receipt.branchId, actor);
  return receipt;
};

const createGoodsReceipt = async (businessId: string, purchaseOrderId: string, actor: Actor) => prisma.$transaction(async (tx) => {
  const order = await getPurchaseOrderForUpdate(tx, businessId, purchaseOrderId);
  await assertBranchAccess(tx, businessId, order.destinationBranchId, actor);
  if (!['APPROVED', 'PARTIALLY_RECEIVED'].includes(order.status)) throw conflict('Goods can be received only against an approved, not fully received purchase order');
  await activeBusinessBranch(tx, businessId, order.destinationBranchId);
  const openReceipt = await tx.goodsReceipt.findFirst({ where: { purchaseOrderId, status: { in: ['DRAFT', 'SUBMITTED', 'DISCREPANCY'] } }, select: { id: true } });
  if (openReceipt) throw conflict('Finish or resolve the existing goods receipt before creating another');
  const received = await tx.goodsReceiptItem.groupBy({ by: ['purchaseOrderItemId'], where: { purchaseOrderItem: { purchaseOrderId }, goodsReceipt: { status: 'APPROVED' } }, _sum: { acceptedQty: true } });
  const receivedByItem = new Map(received.map((item) => [item.purchaseOrderItemId, item._sum.acceptedQty ?? 0]));
  const outstanding = order.items.map((item) => ({ item, remaining: item.quantity - (receivedByItem.get(item.id) ?? 0) })).filter(({ remaining }) => remaining > 0);
  if (!outstanding.length) throw conflict('Purchase order has no outstanding quantities');
  const receipt = await tx.goodsReceipt.create({
    data: { businessId, purchaseOrderId, branchId: order.destinationBranchId, receivedByMemberId: actor.memberId, items: { create: outstanding.map(({ item, remaining }) => ({ purchaseOrderItemId: item.id, variantId: item.variantId, expectedQty: remaining })) } },
    include: goodsReceiptInclude,
  });
  await auditLog(tx, { businessId, branchId: receipt.branchId, actorUserId: actor.userId, actorMemberId: actor.memberId, action: 'GOODS_RECEIPT_CREATED', entityType: 'GoodsReceipt', entityId: receipt.id, metadata: { purchaseOrderId } });
  return receipt;
});

const submitGoodsReceipt = async (businessId: string, receiptId: string, actor: Actor, payload: TSubmitGoodsReceiptPayload) => prisma.$transaction(async (tx) => {
  const receipt = await getGoodsReceiptForUpdate(tx, businessId, receiptId);
  await assertBranchAccess(tx, businessId, receipt.branchId, actor);
  if (receipt.status !== 'DRAFT') throw conflict('Only draft goods receipts can be submitted');
  const updates = new Map(payload.items.map((item) => [item.itemId, item]));
  for (const input of payload.items) {
    const item = receipt.items.find((candidate) => candidate.id === input.itemId);
    if (!item) throw new AppError(httpStatus.BAD_REQUEST, 'Every submitted item must belong to this goods receipt');
    if (input.acceptedQty > item.expectedQty) throw conflict('Accepted quantity exceeds the outstanding purchase order quantity');
    await tx.goodsReceiptItem.update({ where: { id: item.id }, data: { receivedQty: input.receivedQty, acceptedQty: input.acceptedQty, damagedQty: input.damagedQty, reason: input.reason ?? null } });
  }
  if (![...updates.values()].some((item) => item.receivedQty > 0)) throw new AppError(httpStatus.BAD_REQUEST, 'At least one received quantity must be greater than zero');
  const updated = await tx.goodsReceipt.update({ where: { id: receiptId }, data: { status: 'SUBMITTED', submittedAt: new Date() }, include: goodsReceiptInclude });
  await auditLog(tx, { businessId, branchId: receipt.branchId, actorUserId: actor.userId, actorMemberId: actor.memberId, action: 'GOODS_RECEIPT_SUBMITTED', entityType: 'GoodsReceipt', entityId: receipt.id, metadata: { itemCount: payload.items.length } });
  return updated;
});

const reportGoodsReceiptDiscrepancy = async (businessId: string, receiptId: string, actor: Actor, reason: string) => prisma.$transaction(async (tx) => {
  const receipt = await getGoodsReceiptForUpdate(tx, businessId, receiptId);
  await assertBranchAccess(tx, businessId, receipt.branchId, actor);
  if (receipt.status !== 'SUBMITTED') throw conflict('A discrepancy can be reported only for a submitted receipt');
  const updated = await tx.goodsReceipt.update({ where: { id: receiptId }, data: { status: 'DISCREPANCY', discrepancyReason: reason }, include: goodsReceiptInclude });
  await auditLog(tx, { businessId, branchId: receipt.branchId, actorUserId: actor.userId, actorMemberId: actor.memberId, action: 'GOODS_RECEIPT_DISCREPANCY_REPORTED', entityType: 'GoodsReceipt', entityId: receiptId, metadata: { reason } });
  return updated;
});

const approveGoodsReceipt = async (businessId: string, receiptId: string, actor: Actor) => prisma.$transaction(async (tx) => {
  const receipt = await getGoodsReceiptForUpdate(tx, businessId, receiptId);
  await assertBranchAccess(tx, businessId, receipt.branchId, actor);
  if (actor.role === 'STAFF') throw new AppError(httpStatus.FORBIDDEN, 'Manager or Admin access required to approve a goods receipt');
  if (!['SUBMITTED', 'DISCREPANCY'].includes(receipt.status)) throw conflict('Only submitted receipts can be approved');
  const order = await getPurchaseOrderForUpdate(tx, businessId, receipt.purchaseOrderId);
  const movements: Array<{ variantId: string; quantity: number }> = [];
  for (const item of receipt.items) {
    if (item.receivedQty > 0) {
      await tx.inventoryBalance.upsert({
        where: { branchId_variantId: { branchId: receipt.branchId, variantId: item.variantId } },
        create: { branchId: receipt.branchId, variantId: item.variantId, quantityOnHand: item.receivedQty, quantityDamaged: item.damagedQty },
        update: { quantityOnHand: { increment: item.receivedQty }, quantityDamaged: { increment: item.damagedQty } },
      });
      await tx.inventoryLedgerEntry.create({ data: { businessId, branchId: receipt.branchId, variantId: item.variantId, movementType: 'PURCHASE_RECEIPT', quantityDelta: item.receivedQty, referenceType: 'GoodsReceipt', referenceId: receipt.id, actorId: actor.userId, reason: item.reason ?? receipt.discrepancyReason } });
      movements.push({ variantId: item.variantId, quantity: item.receivedQty });
    }
  }
  const updatedReceipt = await tx.goodsReceipt.update({ where: { id: receiptId }, data: { status: 'APPROVED', approvedByMemberId: actor.memberId, approvedAt: new Date() }, include: goodsReceiptInclude });
  const totals = await tx.goodsReceiptItem.groupBy({ by: ['purchaseOrderItemId'], where: { purchaseOrderItem: { purchaseOrderId: order.id }, goodsReceipt: { status: 'APPROVED' } }, _sum: { acceptedQty: true } });
  const acceptedByItem = new Map(totals.map((item) => [item.purchaseOrderItemId, item._sum.acceptedQty ?? 0]));
  const complete = order.items.every((item) => (acceptedByItem.get(item.id) ?? 0) >= item.quantity);
  await tx.purchaseOrder.update({ where: { id: order.id }, data: { status: complete ? 'RECEIVED' : 'PARTIALLY_RECEIVED' } });
  await auditLog(tx, { businessId, branchId: receipt.branchId, actorUserId: actor.userId, actorMemberId: actor.memberId, action: 'GOODS_RECEIPT_APPROVED', entityType: 'GoodsReceipt', entityId: receipt.id, metadata: { movements: movements as unknown as Prisma.InputJsonValue } });
  return updatedReceipt;
});

export const ProcurementService = {
  listSuppliers, getSupplier, createSupplier, updateSupplier, deactivateSupplier,
  createPurchaseOrder, listPurchaseOrders, getPurchaseOrder, updatePurchaseOrder, approvePurchaseOrder, cancelPurchaseOrder,
  createGoodsReceipt, listGoodsReceipts, getGoodsReceipt, submitGoodsReceipt, approveGoodsReceipt, reportGoodsReceiptDiscrepancy,
};
