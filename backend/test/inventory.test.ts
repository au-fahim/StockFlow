import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/app/lib/prisma';
import { InventoryService } from '../src/app/modules/inventory/inventory.service';
import { api, createStore, emptyDatabase, type Store } from './helpers/store';

let s: Store;
beforeAll(async () => {
  await emptyDatabase();
  s = await createStore();
}, 60_000);
afterAll(() => prisma.$disconnect());

const context = () => ({
  businessId: s.business.id,
  branchId: s.a.id,
  referenceType: 'Test',
  referenceId: randomUUID(),
});

describe('stock engine', () => {
  it('lets exactly 10 of 20 simultaneous reservations take the last 10 units', async () => {
    const { variantId } = await s.product('Race', 100, 10);
    const results = await Promise.allSettled(
      Array.from({ length: 20 }, () =>
        prisma.$transaction(
          (tx) => InventoryService.reserve(tx, context(), [{ variantId, quantity: 1 }]),
          { maxWait: 20_000, timeout: 20_000 },
        ),
      ),
    );
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(10);
    expect(await s.stock(variantId)).toEqual([10, 10, 0]);
    expect(
      await prisma.inventoryLedgerEntry.count({ where: { variantId, movementType: 'RESERVE' } }),
    ).toBe(10);
  });

  it('writes stock and ledger together, or neither', async () => {
    const { variantId } = await s.product('Rollback', 100, 5);
    await expect(
      prisma.$transaction(async (tx) => {
        await InventoryService.deduct(tx, context(), [{ variantId, quantity: 2 }], 'POS_SALE');
        throw new Error('later step failed');
      }),
    ).rejects.toThrow('later step failed');
    // A ledger row that cannot be saved must undo the stock change.
    await expect(
      prisma.$transaction((tx) =>
        InventoryService.deduct(
          tx,
          { ...context(), actorMemberId: randomUUID() },
          [{ variantId, quantity: 2 }],
          'POS_SALE',
        ),
      ),
    ).rejects.toThrow();
    expect(await s.stock(variantId)).toEqual([5, 0, 0]);
    expect(await prisma.inventoryLedgerEntry.count({ where: { variantId } })).toBe(1);
  });

  it('records every kind of movement with correct balances', async () => {
    const { variantId } = await s.product('Moves', 100, 10);
    const line = (quantity: number) => [{ variantId, quantity }];
    await prisma.$transaction(async (tx) => {
      await InventoryService.reserve(tx, context(), line(4));
      await InventoryService.release(tx, context(), line(1));
      await InventoryService.deduct(tx, context(), line(3), 'ONLINE_SALE');
      await InventoryService.receive(tx, context(), line(2), 'RETURN', 'DAMAGED');
      await InventoryService.adjust(tx, context(), variantId, -1);
    });
    expect(await s.stock(variantId)).toEqual([8, 0, 2]);
    const rows = await prisma.inventoryLedgerEntry.findMany({ where: { variantId } });
    const row = (type: string) => {
      const r = rows.find((x) => x.movementType === type);
      return [r?.quantityDelta, r?.balanceAfter, r?.availableAfter];
    };
    expect(row('RECEIPT')).toEqual([10, 10, 10]);
    expect(row('RESERVE')).toEqual([-4, 10, 6]);
    expect(row('RELEASE')).toEqual([1, 10, 7]);
    expect(row('ONLINE_SALE')).toEqual([-3, 7, 7]);
    expect(row('RETURN')).toEqual([2, 9, 7]);
    expect(row('ADJUSTMENT')).toEqual([-1, 8, 6]);
  });

  it('refuses bad quantities, reserved or damaged stock, and ledger edits', async () => {
    const { variantId } = await s.product('Limits', 100, 3);
    const deduct = (quantity: number) =>
      prisma.$transaction((tx) =>
        InventoryService.deduct(tx, context(), [{ variantId, quantity }], 'POS_SALE'),
      );
    for (const bad of [0, -1, 1.5]) await expect(deduct(bad)).rejects.toThrow('whole number');
    await prisma.$transaction((tx) =>
      InventoryService.reserve(tx, context(), [{ variantId, quantity: 2 }]),
    );
    await expect(deduct(2)).rejects.toThrow('Not enough stock');
    const where = { variantId };
    await expect(
      prisma.inventoryLedgerEntry.updateMany({ where, data: { quantityDelta: 99 } }),
    ).rejects.toThrow('append-only');
    await expect(prisma.inventoryLedgerEntry.deleteMany({ where })).rejects.toThrow('append-only');
  });
});

describe('stock routes', () => {
  it('shows a branch only to its own team and Admins', async () => {
    const path = api(`/branches/${s.a.id}/inventory`);
    await s.cashier.get(path).expect(200);
    await s.admin.get(path).expect(200);
    await s.staffB.get(path).expect(403);
    await s.stranger.get(path).expect(404); // an Admin, but of another business
    await s.buyer.get(path).expect(403);
    await s.admin.get(api(`/branches/${s.foreign.id}/inventory`)).expect(404);
    await s.staffB.get(api(`/branches/${s.a.id}/inventory-ledger`)).expect(403);
  });

  it('searches, pages and calculates available stock', async () => {
    const { variantId, barcode } = await s.product('Findable', 100, 7);
    await prisma.$transaction((tx) =>
      InventoryService.reserve(tx, context(), [{ variantId, quantity: 2 }]),
    );
    const path = api(`/branches/${s.a.id}/inventory`);
    const found = await s.cashier.get(path).query({ search: barcode }).expect(200);
    expect(found.body.data).toHaveLength(1);
    expect(found.body.data[0].quantityAvailable).toBe(5);
    const page = await s.cashier.get(path).query({ limit: 2 }).expect(200);
    expect(page.body.data).toHaveLength(2);
    expect(page.body.meta.dataCount).toBeGreaterThan(2);
    await s.cashier.get(path).query({ limit: 1000 }).expect(400);
    const log = await s.cashier
      .get(api(`/branches/${s.a.id}/inventory-ledger`))
      .query({ variantId })
      .expect(200);
    expect(log.body.data.map((r: { movementType: string }) => r.movementType)).toEqual([
      'RESERVE',
      'RECEIPT',
    ]);
  });
});
