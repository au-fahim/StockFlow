import httpStatus from 'http-status';
import { Prisma, type InventoryMovementType, type MembershipRole } from '../../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma';
import AppError from '../../utils/appError';
import { auditLog } from '../../utils/auditLog';
import type { TAdjustmentListQuery, TCreateAdjustmentPayload, TInventoryLedgerQuery, TInventoryListQuery } from './inventory.validation';

type DbClient = Prisma.TransactionClient | typeof prisma;
type InventoryActor = { memberId: string; userId: string; role: MembershipRole };

const notFound = (message: string) => new AppError(httpStatus.NOT_FOUND, message);
const conflict = (message: string) => new AppError(httpStatus.CONFLICT, message);

const ensureBranch = async (client: DbClient, businessId: string, branchId: string) => {
    const branch = await client.branch.findFirst({ where: { id: branchId, businessId, status: 'ACTIVE', deletedAt: null }, select: { id: true } });
    if (!branch) throw notFound('Active branch not found');
};

const ensureVariant = async (client: DbClient, businessId: string, variantId: string) => {
    const variant = await client.productVariant.findFirst({
        where: { id: variantId, businessId, deletedAt: null, product: { businessId, deletedAt: null } },
        select: { id: true },
    });
    if (!variant) throw notFound('Product variant not found');
};

const ensureHistoricalMovementTarget = async (client: Prisma.TransactionClient, businessId: string, branchId: string, variantId: string) => {
    const [branch, variant] = await Promise.all([
        client.branch.findFirst({ where: { id: branchId, businessId, deletedAt: null }, select: { id: true } }),
        client.productVariant.findFirst({ where: { id: variantId, businessId, product: { businessId } }, select: { id: true } }),
    ]);
    if (!branch || !variant) throw notFound('Branch or product variant not found');
};

const assertBranchAccess = async (client: DbClient, businessId: string, branchId: string, actor: InventoryActor, approverOnly = false) => {
    await ensureBranch(client, businessId, branchId);
    if (actor.role === 'ADMIN') return;
    if (approverOnly && actor.role !== 'MANAGER') throw new AppError(httpStatus.FORBIDDEN, 'Only an assigned Manager or Admin can approve adjustments');
    const now = new Date();
    const assignment = await client.branchAssignment.findFirst({
        where: { businessId, branchId, businessMemberId: actor.memberId, status: 'ACTIVE', activeFrom: { lte: now }, OR: [{ activeTo: null }, { activeTo: { gt: now } }] },
        select: { id: true },
    });
    if (!assignment) throw new AppError(httpStatus.FORBIDDEN, 'Active branch assignment required');
    const suspension = await client.membershipSuspension.findFirst({
        where: { businessId, businessMemberId: actor.memberId, status: 'ACTIVE', startsAt: { lte: now }, OR: [{ branchId: null }, { branchId }], AND: [{ OR: [{ endsAt: null }, { endsAt: { gt: now } }] }] },
        select: { id: true },
    });
    if (suspension) throw new AppError(httpStatus.FORBIDDEN, 'Membership is suspended for this branch');
};

const inventoryWhere = (businessId: string, branchId: string): Prisma.InventoryBalanceWhereInput => ({
    branchId,
    branch: { businessId, deletedAt: null },
    variant: { businessId, deletedAt: null, product: { businessId, deletedAt: null } },
});

const inventoryDto = (balance: {
    id: string; branchId: string; variantId: string; quantityOnHand: number; quantityReserved: number;
    quantityDamaged: number; lowStockThreshold: number | null; updatedAt: Date;
}) => ({
    ...balance,
    quantityAvailable: balance.quantityOnHand - balance.quantityReserved - balance.quantityDamaged,
    isLowStock: balance.lowStockThreshold !== null && balance.quantityOnHand - balance.quantityReserved - balance.quantityDamaged <= balance.lowStockThreshold,
});

const listBranchInventory = async (businessId: string, branchId: string, query: TInventoryListQuery) => {
    const where = inventoryWhere(businessId, branchId);
    const balances = await prisma.inventoryBalance.findMany({
        where,
        include: { variant: { include: { product: true } } },
        orderBy: [{ variant: { product: { name: 'asc' } } }, { variant: { variantName: 'asc' } }],
    });
    const search = query.search?.toLocaleLowerCase();
    const filtered = balances.map((balance) => ({ ...inventoryDto(balance), product: balance.variant.product, variant: balance.variant }))
        .filter((balance) => !search || [balance.product.name, balance.product.sku, balance.variant.variantName, balance.variant.barcode ?? ''].some((value) => value.toLocaleLowerCase().includes(search)))
        .filter((balance) => query.lowStockOnly !== 'true' || balance.isLowStock);
    const total = filtered.length;
    const items = filtered.slice((query.page - 1) * query.limit, query.page * query.limit);
    return { items, pagination: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) } };
};

const getBranchInventory = async (businessId: string, branchId: string, variantId: string) => {
    await ensureBranch(prisma, businessId, branchId);
    await ensureVariant(prisma, businessId, variantId);
    const balance = await prisma.inventoryBalance.findUnique({ where: { branchId_variantId: { branchId, variantId } } });
    return balance ? inventoryDto(balance) : {
        id: null, branchId, variantId, quantityOnHand: 0, quantityReserved: 0,
        quantityDamaged: 0, lowStockThreshold: null, updatedAt: null, quantityAvailable: 0, isLowStock: false,
    };
};

const listLedger = async (businessId: string, branchId: string, query: TInventoryLedgerQuery) => {
    const where: Prisma.InventoryLedgerEntryWhereInput = {
        businessId, branchId,
        ...(query.variantId ? { variantId: query.variantId } : {}),
        ...(query.movementType ? { movementType: query.movementType } : {}),
        ...(query.from || query.to ? { createdAt: { ...(query.from ? { gte: new Date(query.from) } : {}), ...(query.to ? { lte: new Date(query.to) } : {}) } } : {}),
    };
    const [total, items] = await Promise.all([
        prisma.inventoryLedgerEntry.count({ where }),
        prisma.inventoryLedgerEntry.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (query.page - 1) * query.limit, take: query.limit }),
    ]);
    return { items, pagination: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) } };
};

const activeAssignedBranchIds = async (businessId: string, actor: InventoryActor) => {
    const now = new Date();
    const assignments = await prisma.branchAssignment.findMany({
        where: { businessId, businessMemberId: actor.memberId, status: 'ACTIVE', activeFrom: { lte: now }, OR: [{ activeTo: null }, { activeTo: { gt: now } }], branch: { status: 'ACTIVE', deletedAt: null } },
        select: { branchId: true },
    });
    const suspensions = await prisma.membershipSuspension.findMany({
        where: { businessId, businessMemberId: actor.memberId, status: 'ACTIVE', startsAt: { lte: now }, AND: [{ OR: [{ endsAt: null }, { endsAt: { gt: now } }] }] },
        select: { branchId: true },
    });
    const blocked = new Set(suspensions.map((suspension) => suspension.branchId));
    return assignments.map((assignment) => assignment.branchId).filter((branchId) => !blocked.has(null) && !blocked.has(branchId));
};

const getAvailability = async (businessId: string, variantId: string, actor: InventoryActor) => {
    await ensureVariant(prisma, businessId, variantId);
    const branchIds = actor.role === 'ADMIN'
        ? (await prisma.branch.findMany({ where: { businessId, status: 'ACTIVE', deletedAt: null }, select: { id: true } })).map((branch) => branch.id)
        : await activeAssignedBranchIds(businessId, actor);
    const balances = await prisma.inventoryBalance.findMany({ where: { variantId, branchId: { in: branchIds } }, include: { branch: { select: { id: true, name: true, code: true } } } });
    const byBranch = new Map(balances.map((balance) => [balance.branchId, balance]));
    const branches = await prisma.branch.findMany({ where: { id: { in: branchIds }, businessId, status: 'ACTIVE', deletedAt: null }, select: { id: true, name: true, code: true }, orderBy: { name: 'asc' } });
    const locations = branches.map((branch) => {
        const balance = byBranch.get(branch.id);
        const quantityAvailable = balance ? balance.quantityOnHand - balance.quantityReserved - balance.quantityDamaged : 0;
        return { branch, quantityOnHand: balance?.quantityOnHand ?? 0, quantityReserved: balance?.quantityReserved ?? 0, quantityDamaged: balance?.quantityDamaged ?? 0, quantityAvailable };
    });
    return { variantId, quantityAvailable: locations.reduce((sum, location) => sum + location.quantityAvailable, 0), branches: locations };
};

const createAdjustment = async (businessId: string, actor: InventoryActor, payload: TCreateAdjustmentPayload) =>
    prisma.$transaction(async (tx) => {
        await assertBranchAccess(tx, businessId, payload.branchId, actor);
        await ensureVariant(tx, businessId, payload.variantId);
        const request = await tx.stockAdjustmentRequest.create({
            data: { businessId, branchId: payload.branchId, variantId: payload.variantId, requestedDelta: payload.requestedDelta, reason: payload.reason, requestedById: actor.memberId },
        });
        await auditLog(tx, { businessId, branchId: payload.branchId, actorMemberId: actor.memberId, action: 'STOCK_ADJUSTMENT_REQUESTED', entityType: 'StockAdjustmentRequest', entityId: request.id, metadata: { variantId: payload.variantId, requestedDelta: payload.requestedDelta, reason: payload.reason } });
        return request;
    });

const adjustmentWhere = async (businessId: string, actor: InventoryActor, query: TAdjustmentListQuery): Promise<Prisma.StockAdjustmentRequestWhereInput> => {
    if (actor.role === 'ADMIN') return { businessId, ...(query.branchId ? { branchId: query.branchId } : {}), ...(query.status ? { status: query.status } : {}) };
    const branchIds = await activeAssignedBranchIds(businessId, actor);
    if (query.branchId && !branchIds.includes(query.branchId)) throw new AppError(httpStatus.FORBIDDEN, 'Active branch assignment required');
    return { businessId, branchId: query.branchId ?? { in: branchIds }, ...(query.status ? { status: query.status } : {}) };
};

const listAdjustments = async (businessId: string, actor: InventoryActor, query: TAdjustmentListQuery) => {
    const where = await adjustmentWhere(businessId, actor, query);
    const [total, items] = await Promise.all([
        prisma.stockAdjustmentRequest.count({ where }),
        prisma.stockAdjustmentRequest.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (query.page - 1) * query.limit, take: query.limit }),
    ]);
    return { items, pagination: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) } };
};

const getAdjustment = async (businessId: string, requestId: string, actor: InventoryActor) => {
    const request = await prisma.stockAdjustmentRequest.findFirst({ where: { id: requestId, businessId } });
    if (!request) throw notFound('Stock adjustment request not found');
    await assertBranchAccess(prisma, businessId, request.branchId, actor);
    return request;
};

const decideAdjustment = async (businessId: string, requestId: string, actor: InventoryActor, decision: 'APPROVED' | 'REJECTED', reason?: string) =>
    prisma.$transaction(async (tx) => {
        const preliminary = await tx.stockAdjustmentRequest.findFirst({ where: { id: requestId, businessId }, select: { branchId: true } });
        if (!preliminary) throw notFound('Stock adjustment request not found');
        await assertBranchAccess(tx, businessId, preliminary.branchId, actor, true);
        const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM stock_adjustment_requests WHERE id = ${requestId}::uuid AND business_id = ${businessId}::uuid FOR UPDATE`;
        if (!locked.length) throw notFound('Stock adjustment request not found');
        const request = await tx.stockAdjustmentRequest.findFirst({ where: { id: requestId, businessId } });
        if (!request) throw notFound('Stock adjustment request not found');
        if (request.status !== 'PENDING') throw conflict('Stock adjustment request has already been decided');
        if (decision === 'REJECTED') {
            const updated = await tx.stockAdjustmentRequest.update({ where: { id: request.id }, data: { status: 'REJECTED', rejectedById: actor.memberId, decisionReason: reason ?? null, resolvedAt: new Date() } });
            await auditLog(tx, { businessId, branchId: request.branchId, actorMemberId: actor.memberId, action: 'STOCK_ADJUSTMENT_REJECTED', entityType: 'StockAdjustmentRequest', entityId: request.id, metadata: { reason: reason ?? '' } });
            return updated;
        }

        await ensureVariant(tx, businessId, request.variantId);
        const current = await tx.inventoryBalance.findUnique({ where: { branchId_variantId: { branchId: request.branchId, variantId: request.variantId } } });
        if (request.requestedDelta < 0) {
            if (!current) throw conflict('Cannot decrease inventory without an existing balance');
            await tx.$queryRaw`SELECT id FROM inventory_balances WHERE id = ${current.id}::uuid FOR UPDATE`;
            const lockedBalance = await tx.inventoryBalance.findUniqueOrThrow({ where: { id: current.id } });
            const nextOnHand = lockedBalance.quantityOnHand + request.requestedDelta;
            if (nextOnHand < lockedBalance.quantityReserved + lockedBalance.quantityDamaged) throw conflict('Adjustment would make available inventory negative');
            await tx.inventoryBalance.update({ where: { id: lockedBalance.id }, data: { quantityOnHand: nextOnHand } });
        } else {
            await tx.inventoryBalance.upsert({
                where: { branchId_variantId: { branchId: request.branchId, variantId: request.variantId } },
                create: { branchId: request.branchId, variantId: request.variantId, quantityOnHand: request.requestedDelta },
                update: { quantityOnHand: { increment: request.requestedDelta } },
            });
        }
        const ledger = await tx.inventoryLedgerEntry.create({ data: { businessId, branchId: request.branchId, variantId: request.variantId, movementType: 'STOCK_ADJUSTMENT', quantityDelta: request.requestedDelta, referenceType: 'StockAdjustmentRequest', referenceId: request.id, actorId: actor.userId, reason: request.reason } });
        const updated = await tx.stockAdjustmentRequest.update({ where: { id: request.id }, data: { status: 'APPROVED', approvedById: actor.memberId, resolvedAt: new Date() } });
        await auditLog(tx, { businessId, branchId: request.branchId, actorMemberId: actor.memberId, action: 'STOCK_ADJUSTMENT_APPROVED', entityType: 'StockAdjustmentRequest', entityId: request.id, metadata: { ledgerEntryId: ledger.id, quantityDelta: request.requestedDelta } });
        return updated;
    });

const releaseReservation = async (
    tx: Prisma.TransactionClient,
    line: { businessId: string; branchId: string; variantId: string; quantity: number; referenceId: string; actorId?: string | null },
) => {
    await ensureHistoricalMovementTarget(tx, line.businessId, line.branchId, line.variantId);
    const result = await tx.inventoryBalance.updateMany({
        where: { branchId: line.branchId, variantId: line.variantId, quantityReserved: { gte: line.quantity } },
        data: { quantityReserved: { decrement: line.quantity } },
    });
    if (!result.count) throw conflict('Stock reservation not found');
    await tx.inventoryLedgerEntry.create({
        data: { businessId: line.businessId, branchId: line.branchId, variantId: line.variantId, movementType: 'RESERVATION_RELEASE', quantityDelta: line.quantity, referenceType: 'Order', referenceId: line.referenceId, actorId: line.actorId ?? null },
    });
};

const restockReturn = async (
    tx: Prisma.TransactionClient,
    line: { businessId: string; branchId: string; variantId: string; quantity: number; referenceId: string; actorId?: string | null },
    condition: 'SELLABLE' | 'DAMAGED',
) => {
    await ensureHistoricalMovementTarget(tx, line.businessId, line.branchId, line.variantId);
    const damaged = condition === 'DAMAGED' ? line.quantity : 0;
    await tx.inventoryBalance.upsert({
        where: { branchId_variantId: { branchId: line.branchId, variantId: line.variantId } },
        create: { branchId: line.branchId, variantId: line.variantId, quantityOnHand: line.quantity, quantityDamaged: damaged },
        update: { quantityOnHand: { increment: line.quantity }, quantityDamaged: { increment: damaged } },
    });
    await tx.inventoryLedgerEntry.create({
        data: { businessId: line.businessId, branchId: line.branchId, variantId: line.variantId, movementType: 'RETURN_RESTOCK', quantityDelta: line.quantity, referenceType: 'ReturnRequest', referenceId: line.referenceId, actorId: line.actorId ?? null },
    });
};

export const InventoryService = {
    listBranchInventory, getBranchInventory, listLedger, getAvailability,
    createAdjustment, listAdjustments, getAdjustment,
    releaseReservation,
    restockReturn,
    approveAdjustment: (businessId: string, requestId: string, actor: InventoryActor) => decideAdjustment(businessId, requestId, actor, 'APPROVED'),
    rejectAdjustment: (businessId: string, requestId: string, actor: InventoryActor, reason: string) => decideAdjustment(businessId, requestId, actor, 'REJECTED', reason),
};
