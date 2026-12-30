import type { Prisma } from '../../generated/prisma/client.js';

type Tx = Prisma.TransactionClient;
type LockedBalance = { variantId: string; quantityOnHand: number; quantityReserved: number; quantityDamaged: number };
type StockChange = { variantId: string; onHand?: number; reserved?: number; damaged?: number };

/** Creates missing balances, locks all of them in one fixed order and returns them by variant. */
export const lockBalances = async (tx: Tx, branchId: string, variantIds: string[]) => {
  const ids = [...new Set(variantIds)].sort();
  await tx.inventoryBalance.createMany({ data: ids.map((variantId) => ({ branchId, variantId })), skipDuplicates: true });
  const rows = await tx.$queryRaw<LockedBalance[]>`
    SELECT variant_id AS "variantId", quantity_on_hand AS "quantityOnHand", quantity_reserved AS "quantityReserved", quantity_damaged AS "quantityDamaged"
    FROM inventory_balances
    WHERE branch_id = ${branchId}::uuid AND variant_id = ANY(${ids}::uuid[])
    ORDER BY variant_id
    FOR UPDATE`;
  return new Map(rows.map((row) => [row.variantId, row]));
};

/** Applies every change in one statement. Call lockBalances for the same variants first. */
export const adjustBalances = async (tx: Tx, branchId: string, changes: StockChange[]) => {
  // UPDATE ... FROM applies only one matching row, so repeated variants are added up first.
  const totals = new Map<string, Required<StockChange>>();
  for (const { variantId, onHand = 0, reserved = 0, damaged = 0 } of changes) {
    const total = totals.get(variantId) ?? { variantId, onHand: 0, reserved: 0, damaged: 0 };
    totals.set(variantId, { variantId, onHand: total.onHand + onHand, reserved: total.reserved + reserved, damaged: total.damaged + damaged });
  }
  const rows = [...totals.values()];
  await tx.$executeRaw`
    UPDATE inventory_balances AS balance
    SET quantity_on_hand = balance.quantity_on_hand + change.on_hand,
        quantity_reserved = balance.quantity_reserved + change.reserved,
        quantity_damaged = balance.quantity_damaged + change.damaged,
        updated_at = NOW()
    FROM unnest(${rows.map((row) => row.variantId)}::uuid[], ${rows.map((row) => row.onHand)}::int[], ${rows.map((row) => row.reserved)}::int[], ${rows.map((row) => row.damaged)}::int[]) AS change(variant_id, on_hand, reserved, damaged)
    WHERE balance.branch_id = ${branchId}::uuid AND balance.variant_id = change.variant_id`;
};
