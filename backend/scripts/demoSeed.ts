// Demo data for local testing and the demo environment. Running it again changes nothing.
import bcrypt from 'bcrypt';
import { ROLE_PERMISSIONS } from '../src/app/config/permissions';
import { prisma } from '../src/app/lib/prisma';
import { InventoryService } from '../src/app/modules/inventory/inventory.service';
import type { MembershipRole } from '../src/generated/prisma/client';

async function main() {
  if (await prisma.business.findFirst()) return console.log('Already seeded');
  const passwordHash = await bcrypt.hash(process.env.SEED_PASSWORD || 'Demo@12345', 12);
  const business = await prisma.business.create({ data: { name: 'Daisy Demo', slug: 'demo' } });
  const branch = await prisma.branch.create({
    data: { businessId: business.id, name: 'Dhanmondi', code: 'DHK' },
  });
  const user = (name: string, email: string) =>
    prisma.user.create({ data: { name, email, passwordHash, status: 'ACTIVE' } });

  const owner = await user('Owner', 'owner@demo.com');
  const admin = await prisma.businessMember.create({
    data: {
      businessId: business.id, userId: owner.id, role: 'ADMIN',
      status: 'ACTIVE', joinedAt: new Date(),
    },
  });
  const staffUser = await user('Staff', 'staff@demo.com');
  const staff = await prisma.businessMember.create({
    data: { businessId: business.id, userId: staffUser.id, role: 'MANAGER', status: 'ACTIVE', joinedAt: new Date() },
  });
  await prisma.branchAssignment.create({
    data: {
      businessId: business.id, businessMemberId: staff.id, branchId: branch.id,
      status: 'ACTIVE', activeFrom: new Date(), assignedById: admin.id,
    },
  });

  const customerUser = await user('Demo Customer', 'customer@demo.com');
  const customer = await prisma.customerProfile.create({
    data: { businessId: business.id, userId: customerUser.id, name: customerUser.name },
  });
  const cashierUser = await user('Cashier', 'cashier@demo.com');
  const cashier = await prisma.businessMember.create({
    data: { businessId: business.id, userId: cashierUser.id, role: 'STAFF', status: 'ACTIVE', joinedAt: new Date() },
  });
  await prisma.branchAssignment.create({
    data: {
      businessId: business.id, businessMemberId: cashier.id, branchId: branch.id,
      status: 'ACTIVE', activeFrom: new Date(), assignedById: admin.id,
    },
  });
  const otherBranches = await Promise.all(
    [['Gulshan', 'GUL', 'Dhaka'], ['Chattogram', 'CTG', 'Chattogram']].map(([name, code, city]) =>
      prisma.branch.create({
        data: {
          businessId: business.id, name: name!, code: code!, deliveryCoverage: { cities: [city!] },
        },
      }),
    ),
  );
  await prisma.rolePermission.createMany({
    data: Object.entries(ROLE_PERMISSIONS).flatMap(([role, keys]) =>
      keys.map((permissionKey) => ({ role: role as MembershipRole, permissionKey })),
    ),
    skipDuplicates: true,
  });

  const category = await prisma.category.create({
    data: { businessId: business.id, name: 'Women', slug: 'women', status: 'ACTIVE' },
  });
  const addProduct = (index: number, name: string, price: number, variants: string[]) =>
    prisma.product.create({
      data: {
        businessId: business.id, categoryId: category.id, name,
        slug: name.toLowerCase().replaceAll(' ', '-'), sku: `DEMO-${index}`,
        status: 'PUBLISHED', createdById: admin.id,
        variants: {
          create: variants.map((variantName, n) => ({
            businessId: business.id, variantName, basePrice: price, status: 'ACTIVE' as const,
            barcode: `890${String(index).padStart(6, '0')}${String(n).padStart(4, '0')}`,
          })),
        },
      },
      include: { variants: true },
    });
  // Opening stock goes through the inventory service, so the ledger explains every unit.
  const openingStock = (branchId: string, variantIds: string[], quantity: number) =>
    prisma.$transaction((tx) =>
      InventoryService.receive(
        tx,
        {
          businessId: business.id, branchId, referenceType: 'OpeningStock',
          referenceId: branchId, actorMemberId: admin.id, reason: 'Opening stock',
        },
        variantIds.map((variantId) => ({ variantId, quantity })),
        'RECEIPT',
      ),
    );

  const orders = [
    { name: 'Linen Dress', price: 2400, status: 'PENDING_BRANCH_CONFIRMATION' as const },
    { name: 'Silk Scarf', price: 900, status: 'COMPLETED' as const },
  ];
  for (const [index, o] of orders.entries()) {
    const product = await addProduct(index, o.name, o.price, ['Standard']);
    const variant = product.variants[0]!;
    await openingStock(branch.id, [variant.id], 20);
    const done = o.status === 'COMPLETED';
    const order = await prisma.order.create({
      data: {
        businessId: business.id, branchId: branch.id, customerId: customer.id,
        orderNumber: `ORD-${1001 + index}`, source: 'ONLINE', fulfillmentType: 'PICKUP',
        orderStatus: o.status, subtotal: o.price, grandTotal: o.price,
        idempotencyKey: `demo-${index}`, placedAt: new Date(),
        completedAt: done ? new Date() : null,
        items: {
          create: {
            variantId: variant.id, productNameSnapshot: o.name, skuSnapshot: `DEMO-${index}`,
            variantSnapshot: { name: 'Standard' }, unitPrice: o.price, quantity: 1,
          },
        },
        orderStatusHistorys: { create: { newStatus: o.status } },
        fulfillment: {
          create: { branchId: branch.id, type: 'PICKUP', status: done ? 'COMPLETED' : 'PENDING' },
        },
        payments: {
          create: {
            businessId: business.id, method: 'PAY_AT_PICKUP', amount: o.price,
            idempotencyKey: `demo-${index}:1`,
            ...(done ? { status: 'PAID', paidAt: new Date(), recordedById: admin.id } : {}),
          },
        },
      },
    });
    if (!done) {
      const tomorrow = new Date(Date.now() + 86_400_000);
      await prisma.$transaction((tx) =>
        InventoryService.reserveForOrder(tx, order, [{ variantId: variant.id, quantity: 1 }], tomorrow),
      );
    }
  }
  await prisma.business.update({ where: { id: business.id }, data: { orderSeq: 1002 } });

  const names = [
    'Cotton Shirt', 'Denim Jacket', 'Wool Coat', 'Pleated Skirt', 'Wide Trousers', 'Knit Sweater',
    'Canvas Tote', 'Leather Belt', 'Printed Blouse', 'Maxi Dress', 'Slim Jeans', 'Jersey Top',
    'Rain Jacket', 'Lounge Set', 'Ankle Boots', 'Running Shoes', 'Sun Hat', 'Evening Clutch',
  ];
  const stocked: string[] = [];
  for (const [n, name] of names.entries()) {
    const product = await addProduct(n + 2, name, 600 + n * 150, ['Small', 'Large']);
    stocked.push(...product.variants.map((v) => v.id));
  }
  for (const b of [branch, ...otherBranches]) await openingStock(b.id, stocked, 25);
  await prisma.inventoryBalance.updateMany({ data: { lowStockThreshold: 5 } });
  console.log('Seeded. Accounts: owner@demo.com, staff@demo.com (manager), cashier@demo.com (staff), customer@demo.com');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    process.exit();
  });
