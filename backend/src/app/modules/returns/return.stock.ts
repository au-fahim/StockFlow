// TEMPORARY. Only the inventory service (SF-114, Arafat) should change stock.
// Replace these two functions with its release() and receive() calls when it lands;
// they do not write inventory ledger entries because that table does not exist yet.
import status from 'http-status';
import type { Prisma } from '../../../generated/prisma/client';
import AppError from '../../utils/appError';

interface ILine {
  branchId: string;
  variantId: string;
  quantity: number;
}

export async function releaseReservation(tx: Prisma.TransactionClient, line: ILine) {
  const result = await tx.inventoryBalance.updateMany({
    where: {
      branchId: line.branchId,
      variantId: line.variantId,
      quantityReserved: { gte: line.quantity },
    },
    data: { quantityReserved: { decrement: line.quantity } },
  });
  if (!result.count) throw new AppError(status.CONFLICT, 'Stock reservation not found');
}

export async function restock(
  tx: Prisma.TransactionClient,
  line: ILine,
  condition: 'SELLABLE' | 'DAMAGED',
) {
  // Damaged goods are on hand but not sellable: available = onHand - reserved - damaged.
  const damaged = condition === 'DAMAGED' ? line.quantity : 0;
  await tx.inventoryBalance.upsert({
    where: { branchId_variantId: { branchId: line.branchId, variantId: line.variantId } },
    create: {
      branchId: line.branchId,
      variantId: line.variantId,
      quantityOnHand: line.quantity,
      quantityDamaged: damaged,
    },
    update: {
      quantityOnHand: { increment: line.quantity },
      quantityDamaged: { increment: damaged },
    },
  });
}
