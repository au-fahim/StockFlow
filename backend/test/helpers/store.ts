import bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import app from '../../src/app';
import { prisma } from '../../src/app/lib/prisma';
import { InventoryService } from '../../src/app/modules/inventory/inventory.service';
import type { MembershipRole } from '../../src/generated/prisma/client';

const password = 'Demo@12345';
const passwordHash = bcrypt.hashSync(password, 4);
export const api = (path: string) => `/api/v1${path}`;

export async function emptyDatabase() {
  const tables = await prisma.$queryRawUnsafe<{ tablename: string }[]>(
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'",
  );
  const names = tables.map((t) => `"${t.tablename}"`).join(',');
  await prisma.$executeRawUnsafe(`TRUNCATE ${names} CASCADE`);
}

const signIn = async (email: string) => {
  const agent = request.agent(app);
  await agent.post(api('/auth/login')).send({ email, password }).expect(200);
  return agent;
};

/** One store with branches A and B, plus an unrelated business. Only A has stock. */
export async function createStore() {
  const business = await prisma.business.create({
    data: { name: 'Store', slug: 'store', settings: { deliveryFee: 60, maxPosDiscountPercent: 10 } },
  });
  const other = await prisma.business.create({ data: { name: 'Other', slug: 'other' } });
  const branchOf = (businessId: string, code: string, cities?: string[]) =>
    prisma.branch.create({
      data: { businessId, name: code, code, ...(cities ? { deliveryCoverage: { cities } } : {}) },
    });
  const a = await branchOf(business.id, 'A', ['Dhaka']);
  const b = await branchOf(business.id, 'B', ['Khulna']);
  const foreign = await branchOf(other.id, 'X');

  const user = (name: string) =>
    prisma.user.create({
      data: { name, email: `${name}@t.com`, passwordHash, status: 'ACTIVE' },
    });
  const member = async (name: string, role: MembershipRole, businessId: string, branchId?: string) => {
    const { id: userId } = await user(name);
    const row = await prisma.businessMember.create({
      data: { businessId, userId, role, status: 'ACTIVE', joinedAt: new Date() },
    });
    if (branchId) {
      await prisma.branchAssignment.create({
        data: {
          businessId, businessMemberId: row.id, branchId, status: 'ACTIVE',
          activeFrom: new Date(Date.now() - 1000), assignedById: row.id,
        },
      });
    }
    return row;
  };
  const owner = await member('owner', 'ADMIN', business.id);
  const cashierMember = await member('cashier', 'STAFF', business.id, a.id);
  await member('manager', 'MANAGER', business.id, a.id);
  await member('staffb', 'STAFF', business.id, b.id);
  await member('stranger', 'ADMIN', other.id);
  await user('buyer');
  await user('buyer2');

  const category = await prisma.category.create({
    data: { businessId: business.id, name: 'All', slug: 'all', status: 'ACTIVE' },
  });
  let n = 0;
  const product = async (name: string, price: number, stock = 0) => {
    n += 1;
    const row = await prisma.product.create({
      data: {
        businessId: business.id, categoryId: category.id, name, slug: `p-${n}`, sku: `P-${n}`,
        status: 'PUBLISHED', createdById: owner.id,
        variants: {
          create: {
            businessId: business.id, variantName: 'One', basePrice: price, status: 'ACTIVE',
            barcode: `BAR-${n}`,
          },
        },
      },
      include: { variants: true },
    });
    const variantId = row.variants[0]!.id;
    if (stock) await receive(a.id, variantId, stock);
    return { productId: row.id, variantId, barcode: `BAR-${n}` };
  };
  const receive = (branchId: string, variantId: string, quantity: number) =>
    prisma.$transaction((tx) =>
      InventoryService.receive(
        tx,
        { businessId: business.id, branchId, referenceType: 'Test', referenceId: randomUUID() },
        [{ variantId, quantity }],
        'RECEIPT',
      ),
    );
  const stock = async (variantId: string, branchId = a.id) => {
    const row = await prisma.inventoryBalance.findUnique({
      where: { branchId_variantId: { branchId, variantId } },
    });
    return [row?.quantityOnHand ?? 0, row?.quantityReserved ?? 0, row?.quantityDamaged ?? 0];
  };
  const [admin, manager, cashier, staffB, stranger, buyer, buyer2] = await Promise.all(
    ['owner', 'manager', 'cashier', 'staffb', 'stranger', 'buyer', 'buyer2'].map((x) =>
      signIn(`${x}@t.com`),
    ),
  );
  return {
    business, a, b, foreign, category, owner, cashierMember, product, receive, stock,
    admin: admin!, manager: manager!, cashier: cashier!, staffB: staffB!, stranger: stranger!,
    buyer: buyer!, buyer2: buyer2!,
  };
}
export type Store = Awaited<ReturnType<typeof createStore>>;
export type Agent = Store['buyer'];
export const key = () => randomUUID();
