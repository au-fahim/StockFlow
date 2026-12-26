import httpStatus from 'http-status';
import { Prisma, type MembershipRole, type StockTransferEventType } from '../../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma';
import AppError from '../../utils/appError';
import { auditLog } from '../../utils/auditLog';
import type { IAuthUser } from '../../middlewares/auth';
import type { TCreateTransferPayload, TDispatchTransferPayload, TReceiveTransferPayload, TTransferListQuery } from './stock-transfer.validation';

type Actor = { memberId: string; userId: string; role: MembershipRole };
type Tx = Prisma.TransactionClient;
type DbClient = Tx | typeof prisma;

const notFound = (message: string) => new AppError(httpStatus.NOT_FOUND, message);
const conflict = (message: string) => new AppError(httpStatus.CONFLICT, message);

const assertBranchAccess = async (tx: DbClient, businessId: string, branchId: string, actor: Actor) => {
    const branch = await tx.branch.findFirst({ where: { id: branchId, businessId, status: 'ACTIVE', deletedAt: null }, select: { id: true } });
    if (!branch) throw notFound('Active branch not found');
    if (actor.role === 'ADMIN') return;
    const now = new Date();
    const [assignment, suspension] = await Promise.all([
        tx.branchAssignment.findFirst({ where: { businessId, branchId, businessMemberId: actor.memberId, status: 'ACTIVE', activeFrom: { lte: now }, OR: [{ activeTo: null }, { activeTo: { gt: now } }] }, select: { id: true } }),
        tx.membershipSuspension.findFirst({ where: { businessId, businessMemberId: actor.memberId, status: 'ACTIVE', startsAt: { lte: now }, OR: [{ branchId: null }, { branchId }], AND: [{ OR: [{ endsAt: null }, { endsAt: { gt: now } }] }] }, select: { id: true } }),
    ]);
    if (!assignment || suspension) throw new AppError(httpStatus.FORBIDDEN, 'Active, unsuspended branch assignment required');
};

const recordEvent = (tx: Tx, transferId: string, eventType: StockTransferEventType, actorId: string, reason?: string, metadata?: Prisma.InputJsonValue) =>
    tx.stockTransferEvent.create({ data: { transferId, eventType, actorId, ...(reason ? { reason } : {}), ...(metadata ? { metadata } : {}) } });

const getTransferForUpdate = async (tx: Tx, businessId: string, transferId: string) => {
    const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM stock_transfers WHERE id = ${transferId}::uuid AND business_id = ${businessId}::uuid FOR UPDATE`;
    if (!locked.length) throw notFound('Stock transfer not found');
    const transfer = await tx.stockTransfer.findFirst({ where: { id: transferId, businessId }, include: { items: true, events: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] } } });
    if (!transfer) throw notFound('Stock transfer not found');
    return transfer;
};

const assertTransferScope = async (businessId: string, transfer: { sourceBranchId: string; destinationBranchId: string }, actor: Actor) => {
    if (actor.role === 'ADMIN') return;
    try {
        await assertBranchAccess(prisma, businessId, transfer.sourceBranchId, actor);
        return;
    } catch (error) {
        if (!(error instanceof AppError) || (error.code !== httpStatus.FORBIDDEN && error.code !== httpStatus.NOT_FOUND)) throw error;
    }
    await assertBranchAccess(prisma, businessId, transfer.destinationBranchId, actor);
};

const createTransfer = async (businessId: string, actor: Actor, payload: TCreateTransferPayload) =>
    prisma.$transaction(async (tx) => {
        await assertBranchAccess(tx, businessId, payload.destinationBranchId, actor);
        const sourceBranch = await tx.branch.findFirst({ where: { id: payload.sourceBranchId, businessId, status: 'ACTIVE', deletedAt: null }, select: { id: true } });
        if (!sourceBranch) throw notFound('Active source branch not found');
        const variants = await tx.productVariant.findMany({ where: { businessId, id: { in: payload.items.map((item) => item.variantId) }, deletedAt: null, product: { businessId, deletedAt: null } }, select: { id: true } });
        if (variants.length !== payload.items.length) throw new AppError(httpStatus.BAD_REQUEST, 'Every transfer item must use an active variant in this business');
        for (const item of payload.items) {
            const balance = await tx.inventoryBalance.findUnique({ where: { branchId_variantId: { branchId: payload.sourceBranchId, variantId: item.variantId } } });
            const available = balance ? balance.quantityOnHand - balance.quantityReserved - balance.quantityDamaged : 0;
            if (available < item.requestedQty) throw conflict('Source branch does not have enough available stock');
        }
        const transfer = await tx.stockTransfer.create({
            data: {
                businessId,
                sourceBranchId: payload.sourceBranchId,
                destinationBranchId: payload.destinationBranchId,
                requestedById: actor.memberId,
                reason: payload.reason ?? null,
                items: { create: payload.items.map((item) => ({ variantId: item.variantId, requestedQty: item.requestedQty })) },
            },
            include: { items: true },
        });
        await recordEvent(tx, transfer.id, 'REQUESTED', actor.userId, payload.reason, { itemCount: transfer.items.length });
        await auditLog(tx, { businessId, branchId: payload.destinationBranchId, actorUserId: actor.userId, actorMemberId: actor.memberId, action: 'STOCK_TRANSFER_REQUESTED', entityType: 'StockTransfer', entityId: transfer.id, metadata: { sourceBranchId: payload.sourceBranchId, destinationBranchId: payload.destinationBranchId, itemCount: transfer.items.length } });
        return tx.stockTransfer.findUniqueOrThrow({ where: { id: transfer.id }, include: { items: true, events: true } });
    });

const assignedBranchIds = async (businessId: string, actor: Actor) => {
    const now = new Date();
    const assignments = await prisma.branchAssignment.findMany({ where: { businessId, businessMemberId: actor.memberId, status: 'ACTIVE', activeFrom: { lte: now }, OR: [{ activeTo: null }, { activeTo: { gt: now } }], branch: { status: 'ACTIVE', deletedAt: null } }, select: { branchId: true } });
    const suspensions = await prisma.membershipSuspension.findMany({ where: { businessId, businessMemberId: actor.memberId, status: 'ACTIVE', startsAt: { lte: now }, AND: [{ OR: [{ endsAt: null }, { endsAt: { gt: now } }] }] }, select: { branchId: true } });
    const blocked = new Set(suspensions.map((suspension) => suspension.branchId));
    return assignments.map((assignment) => assignment.branchId).filter((id) => !blocked.has(null) && !blocked.has(id));
};

const transferScopeWhere = async (businessId: string, actor: Actor, query: TTransferListQuery): Promise<Prisma.StockTransferWhereInput> => {
    if (actor.role === 'ADMIN') return { businessId, ...(query.status ? { status: query.status } : {}), ...(query.branchId ? { OR: [{ sourceBranchId: query.branchId }, { destinationBranchId: query.branchId }] } : {}) };
    const branchIds = await assignedBranchIds(businessId, actor);
    if (query.branchId && !branchIds.includes(query.branchId)) throw new AppError(httpStatus.FORBIDDEN, 'Active branch assignment required');
    return {
        businessId,
        ...(query.status ? { status: query.status } : {}),
        ...(query.branchId ? { OR: [{ sourceBranchId: query.branchId }, { destinationBranchId: query.branchId }] } : { OR: [{ sourceBranchId: { in: branchIds } }, { destinationBranchId: { in: branchIds } }] }),
    };
};

const listTransfers = async (businessId: string, actor: Actor, query: TTransferListQuery) => {
    const where = await transferScopeWhere(businessId, actor, query);
    const [total, items] = await Promise.all([
        prisma.stockTransfer.count({ where }),
        prisma.stockTransfer.findMany({ where, include: { items: true }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (query.page - 1) * query.limit, take: query.limit }),
    ]);
    return { items, pagination: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) } };
};

const getTransfer = async (businessId: string, transferId: string, actor: Actor) => {
    const transfer = await prisma.stockTransfer.findFirst({ where: { id: transferId, businessId }, include: { items: true, events: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] } } });
    if (!transfer) throw notFound('Stock transfer not found');
    await assertTransferScope(businessId, transfer, actor);
    return transfer;
};

const approveTransfer = async (businessId: string, transferId: string, actor: Actor) =>
    prisma.$transaction(async (tx) => {
        const transfer = await getTransferForUpdate(tx, businessId, transferId);
        await assertBranchAccess(tx, businessId, transfer.sourceBranchId, actor);
        if (actor.role !== 'ADMIN' && actor.role !== 'MANAGER') throw new AppError(httpStatus.FORBIDDEN, 'An assigned source-branch Manager or Admin must approve transfers');
        if (transfer.status !== 'REQUESTED') throw conflict('Only requested transfers can be approved');
        const now = new Date();
        for (const item of transfer.items) await tx.stockTransferItem.update({ where: { id: item.id }, data: { approvedQty: item.requestedQty } });
        const updated = await tx.stockTransfer.update({ where: { id: transferId }, data: { status: 'APPROVED', approvedById: actor.memberId, approvedAt: now } });
        await recordEvent(tx, transferId, 'APPROVED', actor.userId);
        await auditLog(tx, { businessId, branchId: transfer.sourceBranchId, actorUserId: actor.userId, actorMemberId: actor.memberId, action: 'STOCK_TRANSFER_APPROVED', entityType: 'StockTransfer', entityId: transferId });
        return updated;
    });

const rejectTransfer = async (businessId: string, transferId: string, actor: Actor, reason: string) =>
    prisma.$transaction(async (tx) => {
        const transfer = await getTransferForUpdate(tx, businessId, transferId);
        await assertBranchAccess(tx, businessId, transfer.sourceBranchId, actor);
        if (actor.role !== 'ADMIN' && actor.role !== 'MANAGER') throw new AppError(httpStatus.FORBIDDEN, 'An assigned source-branch Manager or Admin must reject transfers');
        if (transfer.status !== 'REQUESTED') throw conflict('Only requested transfers can be rejected');
        const updated = await tx.stockTransfer.update({ where: { id: transferId }, data: { status: 'REJECTED', rejectedById: actor.memberId, decisionReason: reason } });
        await recordEvent(tx, transferId, 'REJECTED', actor.userId, reason);
        await auditLog(tx, { businessId, branchId: transfer.sourceBranchId, actorUserId: actor.userId, actorMemberId: actor.memberId, action: 'STOCK_TRANSFER_REJECTED', entityType: 'StockTransfer', entityId: transferId, metadata: { reason } });
        return updated;
    });

const cancelTransfer = async (businessId: string, transferId: string, actor: Actor) =>
    prisma.$transaction(async (tx) => {
        const transfer = await getTransferForUpdate(tx, businessId, transferId);
        if (actor.role !== 'ADMIN' && transfer.requestedById !== actor.memberId) throw new AppError(httpStatus.FORBIDDEN, 'Only the requester or an Admin can cancel this transfer');
        if (!['REQUESTED', 'APPROVED'].includes(transfer.status)) throw conflict('Transfer can no longer be cancelled');
        const updated = await tx.stockTransfer.update({ where: { id: transferId }, data: { status: 'CANCELLED' } });
        await recordEvent(tx, transferId, 'CANCELLED', actor.userId);
        await auditLog(tx, { businessId, actorUserId: actor.userId, actorMemberId: actor.memberId, action: 'STOCK_TRANSFER_CANCELLED', entityType: 'StockTransfer', entityId: transferId });
        return updated;
    });

const dispatchTransfer = async (businessId: string, transferId: string, actor: Actor, payload: TDispatchTransferPayload) =>
    prisma.$transaction(async (tx) => {
        const transfer = await getTransferForUpdate(tx, businessId, transferId);
        await assertBranchAccess(tx, businessId, transfer.sourceBranchId, actor);
        if (!['ADMIN', 'MANAGER', 'STAFF'].includes(actor.role)) throw new AppError(httpStatus.FORBIDDEN, 'Source branch access required');
        if (!['APPROVED', 'DISPATCHED'].includes(transfer.status)) throw conflict('Only approved transfers can be dispatched');
        const dispatched: Array<{ itemId: string; quantity: number; variantId: string }> = [];
        for (const input of payload.items) {
            const item = transfer.items.find((candidate) => candidate.id === input.itemId);
            if (!item || item.approvedQty === null) throw notFound('Approved transfer item not found');
            if (input.dispatchedQty > item.approvedQty - item.dispatchedQty) throw conflict('Dispatch quantity exceeds the remaining approved quantity');
            const balance = await tx.inventoryBalance.findUnique({ where: { branchId_variantId: { branchId: transfer.sourceBranchId, variantId: item.variantId } } });
            if (!balance) throw conflict('Source branch inventory balance not found');
            await tx.$queryRaw`SELECT id FROM inventory_balances WHERE id = ${balance.id}::uuid FOR UPDATE`;
            const lockedBalance = await tx.inventoryBalance.findUniqueOrThrow({ where: { id: balance.id } });
            const available = lockedBalance.quantityOnHand - lockedBalance.quantityReserved - lockedBalance.quantityDamaged;
            if (available < input.dispatchedQty) throw conflict('Source branch no longer has enough available stock');
            await tx.inventoryBalance.update({ where: { id: lockedBalance.id }, data: { quantityOnHand: { decrement: input.dispatchedQty } } });
            await tx.stockTransferItem.update({ where: { id: item.id }, data: { dispatchedQty: { increment: input.dispatchedQty } } });
            await tx.inventoryLedgerEntry.create({ data: { businessId, branchId: transfer.sourceBranchId, variantId: item.variantId, movementType: 'TRANSFER_DISPATCH', quantityDelta: -input.dispatchedQty, referenceType: 'StockTransfer', referenceId: transferId, actorId: actor.userId } });
            dispatched.push({ itemId: item.id, quantity: input.dispatchedQty, variantId: item.variantId });
        }
        const refreshedItems = await tx.stockTransferItem.findMany({ where: { transferId } });
        const fullyDispatched = refreshedItems.every((item) => item.approvedQty !== null && item.dispatchedQty >= item.approvedQty);
        const updated = await tx.stockTransfer.update({ where: { id: transferId }, data: { ...(fullyDispatched ? { status: 'DISPATCHED', dispatchedAt: transfer.dispatchedAt ?? new Date() } : {}) } });
        await recordEvent(tx, transferId, 'DISPATCHED', actor.userId, undefined, { fullyDispatched, items: dispatched as unknown as Prisma.InputJsonValue });
        await auditLog(tx, { businessId, branchId: transfer.sourceBranchId, actorUserId: actor.userId, actorMemberId: actor.memberId, action: 'STOCK_TRANSFER_DISPATCHED', entityType: 'StockTransfer', entityId: transferId, metadata: { fullyDispatched, items: dispatched as unknown as Prisma.InputJsonValue } });
        return updated;
    });

const receiveTransfer = async (businessId: string, transferId: string, actor: Actor, payload: TReceiveTransferPayload) =>
    prisma.$transaction(async (tx) => {
        const transfer = await getTransferForUpdate(tx, businessId, transferId);
        await assertBranchAccess(tx, businessId, transfer.destinationBranchId, actor);
        if (!['DISPATCHED', 'PARTIALLY_RECEIVED'].includes(transfer.status)) throw conflict('Only dispatched transfers can be received');
        const received: Array<{ itemId: string; receivedQty: number; acceptedQty: number; damagedQty: number }> = [];
        for (const input of payload.items) {
            const item = transfer.items.find((candidate) => candidate.id === input.itemId);
            if (!item || input.receivedQty > item.dispatchedQty - item.receivedQty) throw conflict('Received quantity exceeds the dispatched quantity remaining');
            await tx.inventoryBalance.upsert({
                where: { branchId_variantId: { branchId: transfer.destinationBranchId, variantId: item.variantId } },
                create: { branchId: transfer.destinationBranchId, variantId: item.variantId, quantityOnHand: input.receivedQty, quantityDamaged: input.damagedQty },
                update: { quantityOnHand: { increment: input.receivedQty }, quantityDamaged: { increment: input.damagedQty } },
            });
            await tx.stockTransferItem.update({ where: { id: item.id }, data: { receivedQty: { increment: input.receivedQty }, acceptedQty: { increment: input.acceptedQty }, damagedQty: { increment: input.damagedQty } } });
            await tx.inventoryLedgerEntry.create({ data: { businessId, branchId: transfer.destinationBranchId, variantId: item.variantId, movementType: 'TRANSFER_RECEIPT', quantityDelta: input.receivedQty, referenceType: 'StockTransfer', referenceId: transferId, actorId: actor.userId, reason: input.reason ?? null } });
            received.push({ itemId: item.id, receivedQty: input.receivedQty, acceptedQty: input.acceptedQty, damagedQty: input.damagedQty });
        }
        const refreshedItems = await tx.stockTransferItem.findMany({ where: { transferId } });
        const complete = refreshedItems.every((item) => item.receivedQty >= item.dispatchedQty);
        const status = complete ? 'RECEIVED' : 'PARTIALLY_RECEIVED';
        const updated = await tx.stockTransfer.update({ where: { id: transferId }, data: { status, ...(complete ? { receivedAt: new Date() } : {}) } });
        await recordEvent(tx, transferId, 'RECEIVED', actor.userId, undefined, received as unknown as Prisma.InputJsonValue);
        await auditLog(tx, { businessId, branchId: transfer.destinationBranchId, actorUserId: actor.userId, actorMemberId: actor.memberId, action: 'STOCK_TRANSFER_RECEIVED', entityType: 'StockTransfer', entityId: transferId, metadata: { status, items: received as unknown as Prisma.InputJsonValue } });
        return updated;
    });

const reportDiscrepancy = async (businessId: string, transferId: string, actor: Actor, reason: string, metadata?: Record<string, unknown>) =>
    prisma.$transaction(async (tx) => {
        const transfer = await getTransferForUpdate(tx, businessId, transferId);
        await assertBranchAccess(tx, businessId, transfer.destinationBranchId, actor);
        if (!['DISPATCHED', 'PARTIALLY_RECEIVED'].includes(transfer.status)) throw conflict('A discrepancy can be reported only after dispatch');
        const updated = await tx.stockTransfer.update({ where: { id: transferId }, data: { status: 'DISCREPANCY', decisionReason: reason } });
        await recordEvent(tx, transferId, 'DISCREPANCY_REPORTED', actor.userId, reason, metadata as Prisma.InputJsonValue | undefined);
        await auditLog(tx, { businessId, branchId: transfer.destinationBranchId, actorUserId: actor.userId, actorMemberId: actor.memberId, action: 'STOCK_TRANSFER_DISCREPANCY_REPORTED', entityType: 'StockTransfer', entityId: transferId, metadata: { reason } });
        return updated;
    });

export const StockTransferService = {
    createTransfer, listTransfers, getTransfer, approveTransfer, rejectTransfer,
    cancelTransfer, dispatchTransfer, receiveTransfer, reportDiscrepancy,
};
