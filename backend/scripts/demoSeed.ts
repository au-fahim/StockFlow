// Demo data for local testing and the demo environment. SF-003 (team seed) can replace it.
import bcrypt from 'bcrypt';
import { prisma } from '../src/app/lib/prisma';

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
  const category = await prisma.category.create({
    data: { businessId: business.id, name: 'Women', slug: 'women', status: 'ACTIVE' },
  });
  const orders = [
    { name: 'Linen Dress', price: 2400, status: 'PENDING_BRANCH_CONFIRMATION' as const },
    { name: 'Silk Scarf', price: 900, status: 'COMPLETED' as const },
  ];
  for (const [index, o] of orders.entries()) {
    const product = await prisma.product.create({
      data: {
        businessId: business.id, categoryId: category.id, name: o.name,
        slug: o.name.toLowerCase().replaceAll(' ', '-'), sku: `DEMO-${index}`,
        status: 'PUBLISHED', createdById: admin.id,
      },
    });
    const variant = await prisma.productVariant.create({
      data: {
        businessId: business.id, productId: product.id, variantName: 'Standard',
        basePrice: o.price, status: 'ACTIVE',
      },
    });
    await prisma.inventoryBalance.create({
      data: {
        branchId: branch.id, variantId: variant.id, quantityOnHand: 20,
        quantityReserved: o.status === 'COMPLETED' ? 0 : 1,
      },
    });
    const order = await prisma.order.create({
      data: {
        businessId: business.id, branchId: branch.id, customerId: customer.id,
        orderNumber: `ORD-${1001 + index}`, source: 'ONLINE', fulfillmentType: 'PICKUP',
        orderStatus: o.status, subtotal: o.price, grandTotal: o.price,
        idempotencyKey: `demo-${index}`, placedAt: new Date(),
        completedAt: o.status === 'COMPLETED' ? new Date() : null,
        items: {
          create: {
            variantId: variant.id, productNameSnapshot: o.name, skuSnapshot: `DEMO-${index}`,
            variantSnapshot: {}, unitPrice: o.price, quantity: 1,
          },
        },
      },
    });
    if (o.status === 'COMPLETED') {
      await prisma.payment.create({
        data: {
          businessId: business.id,
          orderId: order.id,
          method: 'PAY_AT_PICKUP',
          status: 'PAID',
          amount: o.price,
          idempotencyKey: `demo-payment-${index}`,
          collectedByMemberId: admin.id,
          verifiedByMemberId: admin.id,
          paidAt: new Date(),
        },
      });
    }
  }
  console.log('Seeded. Accounts: owner@demo.com, staff@demo.com, customer@demo.com');
}

main().finally(() => prisma.$disconnect());
