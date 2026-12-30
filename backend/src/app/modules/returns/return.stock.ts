import type { Prisma } from '../../../generated/prisma/client';
import { InventoryService } from '../inventory/inventory.service';

interface ILine {
  businessId: string;
  branchId: string;
  variantId: string;
  quantity: number;
  referenceId: string;
  actorId?: string | null;
}

export function releaseReservation(tx: Prisma.TransactionClient, line: ILine) {
  return InventoryService.releaseReservation(tx, line);
}

export function restock(
  tx: Prisma.TransactionClient,
  line: ILine,
  condition: 'SELLABLE' | 'DAMAGED',
) {
  return InventoryService.restockReturn(tx, line, condition);
}
