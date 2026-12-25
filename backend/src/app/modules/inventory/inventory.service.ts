import status from 'http-status';
import type {
  InventoryMovementType,
  Prisma,
  StockReservationStatus,
} from '../../../generated/prisma/client';
import { invalidateCatalog } from '../../lib/cache';
import { prisma } from '../../lib/prisma';
import { emitEvent } from '../../lib/realtime';
import AppError from '../../utils/appError';

/*
 * The only code that changes stock. Every function takes the caller's transaction, so stock,
 * ledger and the business record are saved or rolled back together. Call `stockChanged()`
 * after the transaction commits.
 */

type Tx = Prisma.TransactionClient;

export interface IStockLine {
  variantId: string;
  quantity: number;
}
export interface IStockContext {
  businessId: string;
  branchId: string;
  /** The record that caused the movement, for example 'Order' and its id. */
  referenceType: string;
  referenceId: string;
  actorMemberId?: string | null | undefined;
  reason?: string | null | undefined;
}
interface IBalance {
  onHand: number;
  reserved: number;
  damaged: number;
}

/** One change per variant, in a fixed order, so two transactions cannot deadlock. */
function normalise(lines: IStockLine[]) {
  const byVariant = new Map<string, number>();
  for (const { variantId, quantity } of lines) {
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new AppError(status.BAD_REQUEST, 'Quantity must be a whole number above zero');
    }
    byVariant.set(variantId, (byVariant.get(variantId) ?? 0) + quantity);
  }
  return [...byVariant].sort(([a], [b]) => (a < b ? -1 : 1));
}

/**
 * Changes one balance and writes its ledger row. The conditions are part of the UPDATE, so
 * PostgreSQL checks them again after waiting for a concurrent change to the same row.
 *
 * Ledger: `quantityDelta` is the units moved (RESERVE and RELEASE move sellable stock, not
 * physical stock), `balanceAfter` is on hand, `availableAfter` is what can still be sold.
 */
async function apply(
  tx: Tx,
  context: IStockContext,
  variantId: string,
  movementType: InventoryMovementType,
  quantityDelta: number,
  change: Partial<IBalance>,
) {
  const { onHand = 0, reserved = 0, damaged = 0 } = change;
  const [balance] = await tx.$queryRaw<IBalance[]>`
    UPDATE "inventory_balances" SET
      "quantity_on_hand" = "quantity_on_hand" + ${onHand}::int,
      "quantity_reserved" = "quantity_reserved" + ${reserved}::int,
      "quantity_damaged" = "quantity_damaged" + ${damaged}::int,
      "updated_at" = now()
    WHERE "branch_id" = ${context.branchId}::uuid AND "variant_id" = ${variantId}::uuid
      AND "quantity_on_hand" + ${onHand}::int >= 0
      AND "quantity_reserved" + ${reserved}::int >= 0
      AND "quantity_damaged" + ${damaged}::int >= 0
      AND ("quantity_on_hand" + ${onHand}::int) - ("quantity_reserved" + ${reserved}::int)
        - ("quantity_damaged" + ${damaged}::int) >= 0
    RETURNING "quantity_on_hand" AS "onHand", "quantity_reserved" AS "reserved",
      "quantity_damaged" AS "damaged"`;
  if (!balance) throw new AppError(status.CONFLICT, 'Not enough stock at this branch');
  await tx.inventoryLedgerEntry.create({
    data: {
      businessId: context.businessId,
      branchId: context.branchId,
      variantId,
      movementType,
      quantityDelta,
      balanceAfter: balance.onHand,
      availableAfter: balance.onHand - balance.reserved - balance.damaged,
      referenceType: context.referenceType,
      referenceId: context.referenceId,
      actorMemberId: context.actorMemberId ?? null,
      reason: context.reason ?? null,
    },
  });
}

/** Holds sellable stock for an order. */
const reserve = async (tx: Tx, context: IStockContext, lines: IStockLine[]) => {
  for (const [variantId, n] of normalise(lines)) {
    await apply(tx, context, variantId, 'RESERVE', -n, { reserved: n });
  }
};

/** Gives held stock back. */
const release = async (tx: Tx, context: IStockContext, lines: IStockLine[]) => {
  for (const [variantId, n] of normalise(lines)) {
    await apply(tx, context, variantId, 'RELEASE', n, { reserved: -n });
  }
};

/** Takes stock out: ONLINE_SALE uses held stock, the others use free stock. */
const deduct = async (
  tx: Tx,
  context: IStockContext,
  lines: IStockLine[],
  type: 'POS_SALE' | 'ONLINE_SALE' | 'TRANSFER_OUT',
) => {
  for (const [variantId, n] of normalise(lines)) {
    const reserved = type === 'ONLINE_SALE' ? -n : 0;
    await apply(tx, context, variantId, type, -n, { onHand: -n, reserved });
  }
};

/** Creates the balance row for a variant the branch has never stocked. */
const ensureBalance = (tx: Tx, branchId: string, variantId: string) =>
  tx.inventoryBalance.createMany({ data: { branchId, variantId }, skipDuplicates: true });

/** Adds stock. Damaged units are on hand but cannot be sold. */
const receive = async (
  tx: Tx,
  context: IStockContext,
  lines: IStockLine[],
  type: 'RECEIPT' | 'TRANSFER_IN' | 'RETURN',
  condition: 'SELLABLE' | 'DAMAGED' = 'SELLABLE',
) => {
  for (const [variantId, n] of normalise(lines)) {
    await ensureBalance(tx, context.branchId, variantId);
    const damaged = condition === 'DAMAGED' ? n : 0;
    await apply(tx, context, variantId, type, n, { onHand: n, damaged });
  }
};

/** Applies an APPROVED stock adjustment. `delta` can be negative. */
const adjust = async (tx: Tx, context: IStockContext, variantId: string, delta: number) => {
  if (!Number.isInteger(delta) || delta === 0) {
    throw new AppError(status.BAD_REQUEST, 'Adjustment must be a whole number other than zero');
  }
  await ensureBalance(tx, context.branchId, variantId);
  await apply(tx, context, variantId, 'ADJUSTMENT', delta, { onHand: delta });
};

type OrderRef = { id: string; businessId: string; branchId: string };
const orderContext = (order: OrderRef, actorMemberId?: string | null, reason?: string | null) => ({
  businessId: order.businessId,
  branchId: order.branchId,
  referenceType: 'Order',
  referenceId: order.id,
  actorMemberId,
  reason,
});

const reserveForOrder = async (
  tx: Tx,
  order: OrderRef,
  lines: IStockLine[],
  expiresAt: Date,
  reason?: string,
) => {
  await reserve(tx, orderContext(order, null, reason), lines);
  await tx.stockReservation.createMany({
    data: normalise(lines).map(([variantId, quantity]) => ({
      orderId: order.id,
      branchId: order.branchId,
      variantId,
      quantity,
      expiresAt,
    })),
  });
};

/** Ends an order's reservations once. Later calls find nothing active and change nothing. */
const closeReservations = async (
  tx: Tx,
  order: OrderRef,
  outcome: Exclude<StockReservationStatus, 'ACTIVE'>,
  actorMemberId?: string | null,
  reason?: string | null,
) => {
  const rows = await tx.stockReservation.updateManyAndReturn({
    where: { orderId: order.id, status: 'ACTIVE' },
    data: { status: outcome },
  });
  const context = orderContext(order, actorMemberId, reason);
  if (outcome === 'CONSUMED') await deduct(tx, context, rows, 'ONLINE_SALE');
  else await release(tx, context, rows);
};

/** Call after commit: clears cached catalog data and tells open screens to refetch. */
const stockChanged = async (businessId: string, branchId: string, variantIds: string[]) => {
  await invalidateCatalog();
  emitEvent('inventory.updated', { businessId, branchId }, branchId, { variantIds });
};

const balanceInclude = {
  variant: {
    select: {
      id: true,
      variantName: true,
      barcode: true,
      product: { select: { id: true, name: true, sku: true } },
    },
  },
} satisfies Prisma.InventoryBalanceInclude;

const toView = (row: Prisma.InventoryBalanceGetPayload<{ include: typeof balanceInclude }>) => {
  const quantityAvailable = row.quantityOnHand - row.quantityReserved - row.quantityDamaged;
  return {
    ...row,
    quantityAvailable,
    lowStock: row.lowStockThreshold !== null && quantityAvailable <= row.lowStockThreshold,
  };
};

const list = async (
  branchId: string,
  { page, limit, search }: { page: number; limit: number; search?: string | undefined },
) => {
  const contains = { contains: search ?? '', mode: 'insensitive' as const };
  const where: Prisma.InventoryBalanceWhereInput = {
    branchId,
    variant: {
      deletedAt: null,
      ...(search
        ? {
            OR: [
              { barcode: search },
              { variantName: contains },
              { product: { OR: [{ name: contains }, { sku: contains }] } },
            ],
          }
        : {}),
    },
  };
  const [rows, count] = await Promise.all([
    prisma.inventoryBalance.findMany({
      where,
      include: balanceInclude,
      orderBy: [{ variant: { product: { name: 'asc' } } }, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.inventoryBalance.count({ where }),
  ]);
  return { rows: rows.map(toView), count };
};

const get = async (branchId: string, variantId: string) => {
  const row = await prisma.inventoryBalance.findUnique({
    where: { branchId_variantId: { branchId, variantId } },
    include: balanceInclude,
  });
  if (!row) throw new AppError(status.NOT_FOUND, 'This branch does not stock the product');
  return toView(row);
};

const ledger = async (
  branchId: string,
  { page, limit, variantId }: { page: number; limit: number; variantId?: string | undefined },
) => {
  const where = { branchId, ...(variantId ? { variantId } : {}) };
  const [rows, count] = await Promise.all([
    prisma.inventoryLedgerEntry.findMany({
      where,
      include: balanceInclude,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.inventoryLedgerEntry.count({ where }),
  ]);
  return { rows, count };
};

export const InventoryService = {
  reserve,
  release,
  deduct,
  receive,
  adjust,
  reserveForOrder,
  closeReservations,
  stockChanged,
  list,
  get,
  ledger,
};
