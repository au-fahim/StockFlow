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

type Data = Record<string, unknown>;
type Envelope = { data?: Data; message?: string };
let server: ReturnType<typeof app.listen>;
let businessBaseUrl: string;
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
  const response = await fetch(`${businessBaseUrl}${path}`, {
    method,
    headers: { cookie, ...(body ? { 'content-type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { status: response.status, body: (await response.json()) as Envelope };
};

const dataOf = (envelope: Envelope) => {
  assert.ok(envelope.data && typeof envelope.data === 'object');
  return envelope.data;
};

before(async () => {
  server = app.listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address() as AddressInfo;
  const origin = `http://127.0.0.1:${address.port}`;
  businessBaseUrl = `${origin}/api/v1/businesses`;
  authUrl = `${origin}/api/v1/auth/login`;
});

after(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  await prisma.$disconnect();
  await redis.quit();
});

test('staff can use POS and goods receipts in their assigned branch, but cannot access reports, audit logs, or other branches', async () => {
  const passwordHash = await bcrypt.hash('StockFlow-Test-Password-123!', 10);
  const suffix = randomUUID();
  const admin = await prisma.user.create({ data: { name: 'Scope Admin', email: `scope-admin-${suffix}@example.test`, passwordHash, status: 'ACTIVE' } });
  const staff = await prisma.user.create({ data: { name: 'Scope Staff', email: `scope-staff-${suffix}@example.test`, passwordHash, status: 'ACTIVE' } });
  const business = await prisma.business.create({ data: { name: `Scope Store ${suffix}`, slug: `scope-store-${suffix}` } });
  const adminMember = await prisma.businessMember.create({ data: { businessId: business.id, userId: admin.id, role: 'ADMIN', status: 'ACTIVE', joinedAt: new Date() } });
  const staffMember = await prisma.businessMember.create({ data: { businessId: business.id, userId: staff.id, role: 'STAFF', status: 'ACTIVE', joinedAt: new Date() } });
  const ownBranch = await prisma.branch.create({ data: { businessId: business.id, name: 'Own Branch', code: `O-${suffix.slice(0, 10)}` } });
  const otherBranch = await prisma.branch.create({ data: { businessId: business.id, name: 'Other Branch', code: `X-${suffix.slice(0, 10)}` } });
  await prisma.branchAssignment.create({ data: { businessId: business.id, businessMemberId: staffMember.id, branchId: ownBranch.id, status: 'ACTIVE', activeFrom: new Date(Date.now() - 1000), assignedById: adminMember.id } });
  const category = await prisma.category.create({ data: { businessId: business.id, name: 'Scope Category', slug: `scope-${suffix}`, status: 'ACTIVE' } });
  const product = await prisma.product.create({ data: { businessId: business.id, categoryId: category.id, name: 'Scope Product', slug: `scope-product-${suffix}`, sku: `SCOPE-${suffix}`, status: 'PUBLISHED', createdById: adminMember.id } });
  const variant = await prisma.productVariant.create({ data: { businessId: business.id, productId: product.id, variantName: 'Standard', barcode: `BC-${suffix}`, basePrice: 20, status: 'ACTIVE' } });
  await prisma.branchProduct.create({ data: { branchId: ownBranch.id, productId: product.id, isAvailable: true, status: 'ACTIVE' } });
  await prisma.inventoryBalance.create({ data: { branchId: ownBranch.id, variantId: variant.id, quantityOnHand: 5 } });
  const supplier = await prisma.supplier.create({ data: { businessId: business.id, name: 'Scope Supplier', status: 'ACTIVE' } });
  const adminAuth = await login(admin.email);
  const staffAuth = await login(staff.email);
  const sessionIds = [adminAuth.sessionId, staffAuth.sessionId];
  const businessPath = `/${business.id}`;

  const createApprovedOrder = async (destinationBranchId: string) => {
    const created = await request(`${businessPath}/purchase-orders`, adminAuth.cookie, 'POST', {
      supplierId: supplier.id,
      destinationBranchId,
      items: [{ variantId: variant.id, quantity: 2, unitCost: 12.5 }],
    });
    assert.equal(created.status, 201);
    const orderId = dataOf(created.body).id as string;
    const approved = await request(`${businessPath}/purchase-orders/${orderId}/approve`, adminAuth.cookie, 'POST');
    assert.equal(approved.status, 200);
    return orderId;
  };

  try {
    // Staff can run POS and create a goods receipt in their assigned branch.
    const ownPosProducts = await request(`${businessPath}/branches/${ownBranch.id}/pos/products`, staffAuth.cookie);
    assert.equal(ownPosProducts.status, 200);
    assert.equal((dataOf(ownPosProducts.body) as unknown as Array<Data>).length, 1);

    const ownSale = await request(`${businessPath}/pos/orders`, staffAuth.cookie, 'POST', {
      branchId: ownBranch.id,
      idempotencyKey: `scope-pos-${suffix}`,
      items: [{ variantId: variant.id, quantity: 1 }],
    });
    assert.equal(ownSale.status, 201);
    assert.equal(dataOf(ownSale.body).branchId, ownBranch.id);
    assert.equal((await request(`${businessPath}/branches/${ownBranch.id}/pos/summary`, staffAuth.cookie)).status, 200);

    const ownOrderId = await createApprovedOrder(ownBranch.id);
    const ownReceipt = await request(`${businessPath}/goods-receipts`, staffAuth.cookie, 'POST', { purchaseOrderId: ownOrderId });
    assert.equal(ownReceipt.status, 201);
    assert.equal(dataOf(ownReceipt.body).branchId, ownBranch.id);

    // Reports and audit logs stay restricted to ADMIN/MANAGER.
    for (const report of ['business-summary', 'branch-summary', 'sales', 'inventory', 'orders', 'payments', 'products']) {
      assert.equal((await request(`${businessPath}/reports/${report}`, staffAuth.cookie)).status, 403, `staff should not read ${report} report`);
    }
    assert.equal((await request(`${businessPath}/audit-logs`, staffAuth.cookie)).status, 403);
    assert.equal((await request(`${businessPath}/audit-logs/${randomUUID()}`, staffAuth.cookie)).status, 403);
    assert.equal((await request(`${businessPath}/reports/business-summary`, adminAuth.cookie)).status, 200);
    assert.equal((await request(`${businessPath}/audit-logs`, adminAuth.cookie)).status, 200);

    // Staff cannot read or operate on the other branch.
    assert.equal((await request(`${businessPath}/branches/${otherBranch.id}/pos/products`, staffAuth.cookie)).status, 403);
    assert.equal((await request(`${businessPath}/branches/${otherBranch.id}/pos/summary`, staffAuth.cookie)).status, 403);
    assert.equal((await request(`${businessPath}/branches/${otherBranch.id}/inventory`, staffAuth.cookie)).status, 403);
    const otherSale = await request(`${businessPath}/pos/orders`, staffAuth.cookie, 'POST', {
      branchId: otherBranch.id,
      idempotencyKey: `scope-other-pos-${suffix}`,
      items: [{ variantId: variant.id, quantity: 1 }],
    });
    assert.equal(otherSale.status, 403);

    const otherOrderId = await createApprovedOrder(otherBranch.id);
    const otherReceipt = await request(`${businessPath}/goods-receipts`, staffAuth.cookie, 'POST', { purchaseOrderId: otherOrderId });
    assert.equal(otherReceipt.status, 403);
    assert.equal((await request(`${businessPath}/orders?branchId=${otherBranch.id}`, staffAuth.cookie)).status, 403);

    // Admin keeps business-wide access to both branches.
    assert.equal((await request(`${businessPath}/branches/${otherBranch.id}/pos/products`, adminAuth.cookie)).status, 200);
    assert.equal((await request(`${businessPath}/goods-receipts`, adminAuth.cookie, 'POST', { purchaseOrderId: otherOrderId })).status, 201);
  } finally {
    await prisma.session.deleteMany({ where: { id: { in: sessionIds } } });
    await prisma.auditLog.deleteMany({ where: { businessId: business.id } });
    await prisma.goodsReceipt.deleteMany({ where: { businessId: business.id } });
    await prisma.payment.deleteMany({ where: { businessId: business.id } });
    await prisma.order.deleteMany({ where: { businessId: business.id } });
    await prisma.inventoryLedgerEntry.deleteMany({ where: { businessId: business.id } });
    await prisma.inventoryBalance.deleteMany({ where: { branchId: { in: [ownBranch.id, otherBranch.id] } } });
    await prisma.branchProduct.deleteMany({ where: { branchId: { in: [ownBranch.id, otherBranch.id] } } });
    await prisma.purchaseOrder.deleteMany({ where: { businessId: business.id } });
    await prisma.supplier.deleteMany({ where: { businessId: business.id } });
    await prisma.product.delete({ where: { id: product.id } });
    await prisma.category.delete({ where: { id: category.id } });
    await prisma.branch.deleteMany({ where: { id: { in: [ownBranch.id, otherBranch.id] } } });
    await prisma.business.delete({ where: { id: business.id } });
    await prisma.user.deleteMany({ where: { id: { in: [admin.id, staff.id] } } });
  }
});
