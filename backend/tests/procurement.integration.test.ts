import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import bcrypt from 'bcrypt';
import app from '../src/app';
import config from '../src/app/config';
import { prisma } from '../src/app/lib/prisma';
import { redis } from '../src/app/lib/redis';

config.environment = 'development';

type Envelope = { data?: { id: string; status?: string; items?: Array<{ id: string; expectedQty?: number }> }; message?: string };
let server: ReturnType<typeof app.listen>;
let baseUrl: string;
let authUrl: string;

const login = async (email: string) => {
  const response = await fetch(authUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: 'StockFlow-Test-Password-123!' }),
  });
  assert.equal(response.status, 200);
  const cookies = response.headers.getSetCookie();
  const refreshCookie = cookies.find((cookie) => cookie.startsWith('refreshToken='));
  assert.ok(refreshCookie);
  return {
    cookie: cookies.map((cookie) => cookie.split(';')[0]).join('; '),
    sessionId: refreshCookie.split('=')[1]?.split('.')[0] ?? '',
  };
};

const request = async (path: string, cookie: string, method = 'GET', body?: Record<string, unknown>) => {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { cookie, ...(body ? { 'content-type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { status: response.status, body: (await response.json()) as Envelope };
};

before(async () => {
  server = app.listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address() as AddressInfo;
  const origin = `http://127.0.0.1:${address.port}`;
  baseUrl = `${origin}/api/v1/businesses`;
  authUrl = `${origin}/api/v1/auth/login`;
});

after(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  await prisma.$disconnect();
  await redis.quit();
});

test('admin procurement and branch receiving post accepted stock through the inventory ledger', async () => {
  const passwordHash = await bcrypt.hash('StockFlow-Test-Password-123!', 10);
  const suffix = randomUUID();
  const admin = await prisma.user.create({ data: { name: 'Procurement Admin', email: `procurement-admin-${suffix}@example.test`, passwordHash, status: 'ACTIVE' } });
  const staff = await prisma.user.create({ data: { name: 'Procurement Staff', email: `procurement-staff-${suffix}@example.test`, passwordHash, status: 'ACTIVE' } });
  const business = await prisma.business.create({ data: { name: `Procurement ${suffix}`, slug: `procurement-${suffix}` } });
  const adminMember = await prisma.businessMember.create({ data: { businessId: business.id, userId: admin.id, role: 'ADMIN', status: 'ACTIVE', joinedAt: new Date() } });
  const staffMember = await prisma.businessMember.create({ data: { businessId: business.id, userId: staff.id, role: 'STAFF', status: 'ACTIVE', joinedAt: new Date() } });
  const branch = await prisma.branch.create({ data: { businessId: business.id, name: 'Receiving Branch', code: `R-${suffix.slice(0, 10)}` } });
  await prisma.branchAssignment.create({ data: { businessId: business.id, businessMemberId: staffMember.id, branchId: branch.id, status: 'ACTIVE', activeFrom: new Date(Date.now() - 1000), assignedById: adminMember.id } });
  const category = await prisma.category.create({ data: { businessId: business.id, name: 'Receiving Goods', slug: `receiving-${suffix}`, status: 'ACTIVE' } });
  const product = await prisma.product.create({ data: { businessId: business.id, categoryId: category.id, name: 'Receipt Product', slug: `receipt-product-${suffix}`, sku: `SKU-${suffix}`, status: 'PUBLISHED', createdById: adminMember.id } });
  const variant = await prisma.productVariant.create({ data: { businessId: business.id, productId: product.id, variantName: 'Standard', basePrice: 20, status: 'ACTIVE' } });
  const adminAuth = await login(admin.email);
  const staffAuth = await login(staff.email);
  const sessionIds = [adminAuth.sessionId, staffAuth.sessionId];

  try {
    const deniedSupplier = await request(`/${business.id}/suppliers`, staffAuth.cookie, 'POST', { name: 'Unauthorized supplier' });
    assert.equal(deniedSupplier.status, 403);

    const supplierResponse = await request(`/${business.id}/suppliers`, adminAuth.cookie, 'POST', { name: 'Northwind Supply', email: 'orders@northwind.example' });
    assert.equal(supplierResponse.status, 201);
    const supplierId = supplierResponse.body.data.id as string;

    const orderResponse = await request(`/${business.id}/purchase-orders`, adminAuth.cookie, 'POST', {
      supplierId,
      destinationBranchId: branch.id,
      items: [{ variantId: variant.id, quantity: 3, unitCost: 12.5 }],
    });
    assert.equal(orderResponse.status, 201);
    const orderId = orderResponse.body.data.id as string;
    assert.equal(orderResponse.body.data.status, 'DRAFT');

    const approvedOrder = await request(`/${business.id}/purchase-orders/${orderId}/approve`, adminAuth.cookie, 'POST');
    assert.equal(approvedOrder.status, 200);
    assert.equal(approvedOrder.body.data.status, 'APPROVED');

    const createdReceipt = await request(`/${business.id}/goods-receipts`, staffAuth.cookie, 'POST', { purchaseOrderId: orderId });
    assert.equal(createdReceipt.status, 201);
    const receiptId = createdReceipt.body.data.id as string;
    const receiptItemId = createdReceipt.body.data.items[0].id as string;
    const submitted = await request(`/${business.id}/goods-receipts/${receiptId}/submit`, staffAuth.cookie, 'POST', {
      items: [{ itemId: receiptItemId, receivedQty: 3, acceptedQty: 2, damagedQty: 1, reason: 'One unit arrived damaged' }],
    });
    assert.equal(submitted.status, 200);
    assert.equal(submitted.body.data.status, 'SUBMITTED');
    assert.equal((await request(`/${business.id}/goods-receipts/${receiptId}/approve`, staffAuth.cookie, 'POST')).status, 403);

    const discrepancy = await request(`/${business.id}/goods-receipts/${receiptId}/report-discrepancy`, staffAuth.cookie, 'POST', { reason: 'One unit was damaged' });
    assert.equal(discrepancy.status, 200);
    assert.equal(discrepancy.body.data.status, 'DISCREPANCY');
    const approvedReceipt = await request(`/${business.id}/goods-receipts/${receiptId}/approve`, adminAuth.cookie, 'POST');
    assert.equal(approvedReceipt.status, 200);
    assert.equal(approvedReceipt.body.data.status, 'APPROVED');

    const balance = await prisma.inventoryBalance.findUniqueOrThrow({ where: { branchId_variantId: { branchId: branch.id, variantId: variant.id } } });
    assert.equal(balance.quantityOnHand, 3);
    assert.equal(balance.quantityDamaged, 1);
    assert.equal(await prisma.inventoryLedgerEntry.count({ where: { referenceType: 'GoodsReceipt', referenceId: receiptId } }), 1);
    assert.equal((await prisma.purchaseOrder.findUniqueOrThrow({ where: { id: orderId } })).status, 'PARTIALLY_RECEIVED');

    const secondReceipt = await request(`/${business.id}/goods-receipts`, staffAuth.cookie, 'POST', { purchaseOrderId: orderId });
    assert.equal(secondReceipt.status, 201);
    assert.equal(secondReceipt.body.data.items[0].expectedQty, 1);
    const secondReceiptId = secondReceipt.body.data.id as string;
    const secondItemId = secondReceipt.body.data.items[0].id as string;
    assert.equal((await request(`/${business.id}/goods-receipts/${secondReceiptId}/submit`, staffAuth.cookie, 'POST', {
      items: [{ itemId: secondItemId, receivedQty: 1, acceptedQty: 1, damagedQty: 0 }],
    })).status, 200);
    assert.equal((await request(`/${business.id}/goods-receipts/${secondReceiptId}/approve`, adminAuth.cookie, 'POST')).status, 200);
    assert.equal((await prisma.purchaseOrder.findUniqueOrThrow({ where: { id: orderId } })).status, 'RECEIVED');
    assert.equal((await prisma.inventoryBalance.findUniqueOrThrow({ where: { branchId_variantId: { branchId: branch.id, variantId: variant.id } } })).quantityOnHand, 4);
    assert.equal(await prisma.inventoryLedgerEntry.count({ where: { referenceType: 'GoodsReceipt', referenceId: { in: [receiptId, secondReceiptId] } } }), 2);
  } finally {
    await prisma.session.deleteMany({ where: { id: { in: sessionIds } } });
    await prisma.auditLog.deleteMany({ where: { businessId: business.id } });
    await prisma.goodsReceipt.deleteMany({ where: { businessId: business.id } });
    await prisma.purchaseOrder.deleteMany({ where: { businessId: business.id } });
    await prisma.supplier.deleteMany({ where: { businessId: business.id } });
    await prisma.inventoryLedgerEntry.deleteMany({ where: { businessId: business.id } });
    await prisma.inventoryBalance.deleteMany({ where: { branchId: branch.id } });
    await prisma.product.delete({ where: { id: product.id } });
    await prisma.category.delete({ where: { id: category.id } });
    await prisma.branch.delete({ where: { id: branch.id } });
    await prisma.business.delete({ where: { id: business.id } });
    await prisma.user.deleteMany({ where: { id: { in: [admin.id, staff.id] } } });
  }
});
