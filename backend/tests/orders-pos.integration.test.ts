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
type Envelope = { data?: Data; meta?: Data; message?: string };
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
  return { cookie: cookies.map((cookie) => cookie.split(';')[0]).join('; '), sessionId: refreshCookie.split('=')[1]?.split('.')[0] ?? '' };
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
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  await prisma.$disconnect();
  await redis.quit();
});

test('POS validates branch stock and completes an idempotent cash sale through the shared order service', async () => {
  const passwordHash = await bcrypt.hash('StockFlow-Test-Password-123!', 10);
  const suffix = randomUUID();
  const admin = await prisma.user.create({ data: { name: 'POS Admin', email: `pos-admin-${suffix}@example.test`, passwordHash, status: 'ACTIVE' } });
  const staff = await prisma.user.create({ data: { name: 'POS Staff', email: `pos-staff-${suffix}@example.test`, passwordHash, status: 'ACTIVE' } });
  const business = await prisma.business.create({ data: { name: `POS Store ${suffix}`, slug: `pos-store-${suffix}` } });
  const adminMember = await prisma.businessMember.create({ data: { businessId: business.id, userId: admin.id, role: 'ADMIN', status: 'ACTIVE', joinedAt: new Date() } });
  const staffMember = await prisma.businessMember.create({ data: { businessId: business.id, userId: staff.id, role: 'STAFF', status: 'ACTIVE', joinedAt: new Date() } });
  const branch = await prisma.branch.create({ data: { businessId: business.id, name: 'POS Branch', code: `P-${suffix.slice(0, 10)}` } });
  await prisma.branchAssignment.create({ data: { businessId: business.id, businessMemberId: staffMember.id, branchId: branch.id, status: 'ACTIVE', activeFrom: new Date(Date.now() - 1000), assignedById: adminMember.id } });
  const category = await prisma.category.create({ data: { businessId: business.id, name: 'POS Category', slug: `pos-${suffix}`, status: 'ACTIVE' } });
  const product = await prisma.product.create({ data: { businessId: business.id, categoryId: category.id, name: 'POS Product', slug: `pos-product-${suffix}`, sku: `POS-${suffix}`, status: 'PUBLISHED', createdById: adminMember.id } });
  const variant = await prisma.productVariant.create({ data: { businessId: business.id, productId: product.id, variantName: 'Blue / Medium', barcode: `BC-${suffix}`, basePrice: 20, status: 'ACTIVE' } });
  await prisma.branchProduct.create({ data: { branchId: branch.id, productId: product.id, isAvailable: true, priceOverride: 18.75, status: 'ACTIVE' } });
  await prisma.inventoryBalance.create({ data: { branchId: branch.id, variantId: variant.id, quantityOnHand: 5 } });
  const adminAuth = await login(admin.email);
  const staffAuth = await login(staff.email);
  const sessionIds = [adminAuth.sessionId, staffAuth.sessionId];

  try {
    const posPath = `/${business.id}/branches/${branch.id}/pos`;
    const products = await request(`${posPath}/products?search=POS`, staffAuth.cookie);
    assert.equal(products.status, 200);
    const listedItems = dataOf(products.body) as unknown as Array<Data>;
    assert.equal(listedItems.length, 1);
    assert.equal(listedItems[0].variantId, variant.id);

    const barcode = await request(`${posPath}/barcode/${variant.barcode}`, staffAuth.cookie);
    assert.equal(barcode.status, 200);
    assert.equal(dataOf(barcode.body).variantId, variant.id);

    const cart = await request(`${posPath}/cart-validation`, staffAuth.cookie, 'POST', { items: [{ variantId: variant.id, quantity: 2 }] });
    assert.equal(cart.status, 200);
    assert.equal(dataOf(cart.body).valid, true);
    assert.equal(Number(dataOf(cart.body).grandTotal), 37.5);

    const idempotencyKey = `pos-sale-${suffix}`;
    const orderBody = { branchId: branch.id, idempotencyKey, items: [{ variantId: variant.id, quantity: 2 }] };
    const orderResponse = await request(`/${business.id}/pos/orders`, staffAuth.cookie, 'POST', orderBody);
    assert.equal(orderResponse.status, 201);
    const order = dataOf(orderResponse.body);
    const orderId = order.id as string;
    assert.equal(order.source, 'POS');
    assert.equal(order.orderStatus, 'COMPLETED');
    assert.equal(Number(order.grandTotal), 37.5);
    const payments = order.payments as Array<Data>;
    assert.equal(payments[0].method, 'CASH');
    assert.equal(payments[0].status, 'PAID');

    const duplicate = await request(`/${business.id}/pos/orders`, staffAuth.cookie, 'POST', orderBody);
    assert.equal(duplicate.status, 201);
    assert.equal(dataOf(duplicate.body).id, orderId);

    const unavailableCart = await request(`/${business.id}/branches/${branch.id}/pos/cart-validation`, staffAuth.cookie, 'POST', { items: [{ variantId: variant.id, quantity: 4 }] });
    assert.equal(unavailableCart.status, 200);
    assert.equal(dataOf(unavailableCart.body).valid, false);
    const rejectedSale = await request(`/${business.id}/pos/orders`, staffAuth.cookie, 'POST', { branchId: branch.id, idempotencyKey: `pos-short-${suffix}`, items: [{ variantId: variant.id, quantity: 4 }] });
    assert.equal(rejectedSale.status, 409);

    const balance = await prisma.inventoryBalance.findUniqueOrThrow({ where: { branchId_variantId: { branchId: branch.id, variantId: variant.id } } });
    assert.equal(balance.quantityOnHand, 3);
    assert.equal(await prisma.inventoryLedgerEntry.count({ where: { businessId: business.id, referenceType: 'Order', referenceId: orderId, movementType: 'POS_SALE' } }), 1);

    const receipt = await request(`/${business.id}/pos/orders/${orderId}/receipt`, adminAuth.cookie);
    assert.equal(receipt.status, 200);
    assert.equal(dataOf(receipt.body).orderNumber, order.orderNumber);
    const orders = await request(`/${business.id}/orders?source=POS`, staffAuth.cookie);
    assert.equal(orders.status, 200);
    assert.equal((dataOf(orders.body) as unknown as Array<Data>).length, 1);
    const summary = await request(`/${business.id}/branches/${branch.id}/pos/summary`, staffAuth.cookie);
    assert.equal(summary.status, 200);
    assert.equal(dataOf(summary.body).completedSales, 1);
    assert.equal(Number(dataOf(summary.body).grossSales), 37.5);
  } finally {
    await prisma.session.deleteMany({ where: { id: { in: sessionIds } } });
    await prisma.auditLog.deleteMany({ where: { businessId: business.id } });
    await prisma.payment.deleteMany({ where: { businessId: business.id } });
    await prisma.order.deleteMany({ where: { businessId: business.id } });
    await prisma.inventoryLedgerEntry.deleteMany({ where: { businessId: business.id } });
    await prisma.inventoryBalance.deleteMany({ where: { branchId: branch.id } });
    await prisma.branchProduct.deleteMany({ where: { branchId: branch.id } });
    await prisma.product.delete({ where: { id: product.id } });
    await prisma.category.delete({ where: { id: category.id } });
    await prisma.branch.delete({ where: { id: branch.id } });
    await prisma.business.delete({ where: { id: business.id } });
    await prisma.user.deleteMany({ where: { id: { in: [admin.id, staff.id] } } });
  }
});
