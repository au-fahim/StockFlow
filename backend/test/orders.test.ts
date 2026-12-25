import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import { prisma } from '../src/app/lib/prisma';
import { canMove } from '../src/app/modules/orders/order.lifecycle';
import { OrderService } from '../src/app/modules/orders/order.service';
import { sign } from '../src/app/modules/payments/gateway';
import { OrderStatus } from '../src/generated/prisma/enums';
import { type Agent, api, createStore, emptyDatabase, key, type Store } from './helpers/store';

let s: Store;
beforeAll(async () => {
  await emptyDatabase();
  s = await createStore();
}, 60_000);
afterAll(() => prisma.$disconnect());

const sale = (variantId: string, quantity: number, amount: number, extra = {}) => ({
  branchId: s.a.id,
  items: [{ variantId, quantity }],
  payment: { method: 'CASH', amount },
  ...extra,
});
const sell = (who: Agent, body: object, k = key()) =>
  who.post(api('/pos/orders')).set('Idempotency-Key', k).send(body);
const pickup = (variantId: string, quantity = 1, paymentMethod = 'PAY_AT_PICKUP') => ({
  fulfillmentType: 'PICKUP',
  branchId: s.a.id,
  paymentMethod,
  items: [{ variantId, quantity }],
});
const checkout = (body: object, k = key(), who = s.buyer) =>
  who.post(api('/checkout')).set('Idempotency-Key', k).send(body);
const act = (who: Agent, id: string, action: string, body = {}) =>
  who.post(api(`/orders/${id}/${action}`)).send(body);
const setStatus = (id: string, status: string, who = s.cashier) =>
  who.patch(api(`/orders/${id}/status`)).send({ status });
const place = async (body: object) => (await checkout(body).expect(201)).body.data;
const read = async (id: string) => (await s.admin.get(api(`/orders/${id}`)).expect(200)).body.data;

describe('status rules', () => {
  it('allows only the changes in the architecture document', () => {
    const allowed = Object.values(OrderStatus).flatMap((from) =>
      Object.values(OrderStatus)
        .filter((to) => canMove(from, to))
        .map((to) => `${from}>${to}`),
    );
    expect(allowed.sort()).toEqual(
      [
        'PENDING_BRANCH_CONFIRMATION>CONFIRMED',
        'PENDING_BRANCH_CONFIRMATION>REJECTED',
        'PENDING_BRANCH_CONFIRMATION>CANCELLED',
        'PENDING_BRANCH_CONFIRMATION>EXPIRED',
        'CONFIRMED>PROCESSING',
        'CONFIRMED>CANCELLED',
        'PROCESSING>READY_FOR_PICKUP',
        'PROCESSING>OUT_FOR_DELIVERY',
        'PROCESSING>CANCELLED',
        'READY_FOR_PICKUP>COMPLETED',
        'READY_FOR_PICKUP>CANCELLED',
        'OUT_FOR_DELIVERY>COMPLETED',
        'OUT_FOR_DELIVERY>DELIVERY_FAILED',
      ].sort(),
    );
  });
});

describe('POS', () => {
  it('saves order, payment, stock and ledger together, and gives a receipt', async () => {
    const p = await s.product('Shirt', 500, 10);
    const order = (await sell(s.cashier, sale(p.variantId, 2, 1000)).expect(201)).body.data;
    expect(order).toMatchObject({
      source: 'POS', orderStatus: 'COMPLETED', paymentStatus: 'PAID', grandTotal: '1000.00',
      createdByMemberId: s.cashierMember.id,
    });
    expect(order.idempotencyKey).toBeUndefined();
    expect(await s.stock(p.variantId)).toEqual([8, 0, 0]);
    const ledger = await prisma.inventoryLedgerEntry.findFirstOrThrow({
      where: { referenceId: order.id },
    });
    expect(ledger).toMatchObject({ movementType: 'POS_SALE', quantityDelta: -2, balanceAfter: 8 });
    const receipt = (await s.cashier.get(api(`/pos/orders/${order.id}/receipt`)).expect(200)).body;
    expect(receipt.data).toMatchObject({ cashier: 'cashier', grandTotal: '1000.00' });
    await s.staffB.get(api(`/pos/orders/${order.id}/receipt`)).expect(403);
  });

  it('creates one sale when the same request arrives five times at once', async () => {
    const p = await s.product('Double tap', 100, 10);
    const k = key();
    const all = await Promise.all(
      Array.from({ length: 5 }, () => sell(s.cashier, sale(p.variantId, 1, 100), k)),
    );
    expect(all.map((r) => r.status).sort()).toEqual([200, 200, 200, 200, 201]);
    expect(new Set(all.map((r) => r.body.data.id)).size).toBe(1);
    expect(await s.stock(p.variantId)).toEqual([9, 0, 0]);
    await s.cashier.post(api('/pos/orders')).send(sale(p.variantId, 1, 100)).expect(400);
  });

  it('gives different numbers to simultaneous sales and never oversells', async () => {
    const p = await s.product('Last ones', 100, 3);
    const all = await Promise.all(
      Array.from({ length: 6 }, () => sell(s.cashier, sale(p.variantId, 1, 100))),
    );
    const sold = all.filter((r) => r.status === 201);
    expect(sold).toHaveLength(3);
    expect(all.filter((r) => r.status === 409)).toHaveLength(3);
    expect(new Set(sold.map((r) => r.body.data.orderNumber)).size).toBe(3);
    expect(await s.stock(p.variantId)).toEqual([0, 0, 0]);
  });

  it('ignores browser prices and limits discounts', async () => {
    const p = await s.product('Priced', 1000, 10);
    const cheat = sale(p.variantId, 1, 1);
    Object.assign(cheat.items[0]!, { unitPrice: 1 });
    await sell(s.cashier, cheat).expect(409);
    const off = (value: number) => ({ discount: { type: 'PERCENT', value } });
    await sell(s.cashier, sale(p.variantId, 1, 500, off(50))).expect(409);
    const ok = await sell(s.cashier, sale(p.variantId, 1, 900, off(10))).expect(201);
    expect(ok.body.data).toMatchObject({ discountTotal: '100.00', grandTotal: '900.00' });
    await sell(s.cashier, sale(p.variantId, 0, 0)).expect(400);
  });

  it('works only at permitted branches', async () => {
    const p = await s.product('Scoped', 100, 5);
    await sell(s.staffB, sale(p.variantId, 1, 100)).expect(403);
    await sell(s.stranger, sale(p.variantId, 1, 100)).expect(404);
    await sell(s.buyer, sale(p.variantId, 1, 100)).expect(403);
    await request(app).post(api('/pos/orders')).send({}).expect(401);
    await sell(s.admin, sale(p.variantId, 1, 100)).expect(201);
    expect(await s.stock(p.variantId)).toEqual([4, 0, 0]);
  });

  it('finds products by barcode and name, with branch price, offers and switched-off items', async () => {
    const p = await s.product('Barcode Bag', 1000, 5);
    const pos = (path: string) => s.cashier.get(api(`/branches/${s.a.id}/pos/${path}`));
    expect((await pos(`barcode/${p.barcode}`).expect(200)).body.data.unitPrice).toBe('1000.00');
    expect((await pos('products?search=barcode%20bag').expect(200)).body.data).toHaveLength(1);
    await pos('barcode/NOPE').expect(404);

    const listing = await prisma.branchProduct.create({
      data: { branchId: s.a.id, productId: p.productId, priceOverride: 800, status: 'ACTIVE' },
    });
    const offer = {
      businessId: s.business.id, productId: p.productId, title: 'Sale', status: 'ACTIVE' as const,
      discountType: 'PERCENT' as const, startsAt: new Date(Date.now() - 1000),
      endsAt: new Date(Date.now() + 60_000), createdById: s.owner.id,
    };
    await prisma.offer.createMany({
      data: [
        { ...offer, discountValue: 5 },
        { ...offer, discountValue: 25 },
        { ...offer, discountValue: 90, endsAt: new Date(Date.now() - 500) },
        { ...offer, discountValue: 80, branchId: s.b.id },
      ],
    });
    const cart = { items: [{ variantId: p.variantId, quantity: 2 }] };
    const check = await s.cashier
      .post(api(`/branches/${s.a.id}/pos/cart-validation`)).send(cart).expect(200);
    expect(check.body.data).toMatchObject({
      valid: true, subtotal: '1600.00', discountTotal: '400.00', grandTotal: '1200.00',
    });
    await prisma.branchProduct.update({ where: { id: listing.id }, data: { isAvailable: false } });
    await pos(`barcode/${p.barcode}`).expect(404);
    await sell(s.cashier, sale(p.variantId, 1, 600)).expect(409);
  });
});

describe('checkout', () => {
  it('reserves stock at the pickup branch and runs to completion with a pickup code', async () => {
    const p = await s.product('Pickup', 700, 5);
    const quote = await s.buyer.post(api('/checkout/quote')).send(pickup(p.variantId, 2)).expect(200);
    expect(quote.body.data).toMatchObject({ canCheckout: true, grandTotal: '1400.00' });
    const order = await place(pickup(p.variantId, 2));
    expect(order).toMatchObject({
      orderStatus: 'PENDING_BRANCH_CONFIRMATION', paymentStatus: 'PENDING',
    });
    expect(await s.stock(p.variantId)).toEqual([5, 2, 0]);

    await act(s.staffB, order.id, 'confirm').expect(403);
    await act(s.stranger, order.id, 'confirm').expect(404);
    await act(s.buyer, order.id, 'confirm').expect(404);
    await act(s.cashier, order.id, 'confirm').expect(200);
    await act(s.cashier, order.id, 'confirm').expect(409);
    await setStatus(order.id, 'READY_FOR_PICKUP').expect(409);
    await setStatus(order.id, 'PROCESSING').expect(200);
    await setStatus(order.id, 'OUT_FOR_DELIVERY').expect(409);
    await setStatus(order.id, 'COMPLETED').expect(400);
    await act(s.buyer, order.id, 'pickup-code/resend').expect(409);
    await setStatus(order.id, 'READY_FOR_PICKUP').expect(200);

    await act(s.cashier, order.id, 'pickup-code/resend').expect(404); // staff cannot see codes
    await act(s.buyer2, order.id, 'pickup-code/resend').expect(404);
    const { code } = (await act(s.buyer, order.id, 'pickup-code/resend').expect(200)).body.data;
    await act(s.cashier, order.id, 'verify-pickup', { code }).expect(409); // not paid yet
    const cash = (amount: number, who = s.cashier) =>
      who.post(api(`/payments/${order.payments[0].id}/record-cash`)).send({ amount });
    await cash(1400, s.staffB).expect(403);
    await cash(1).expect(409);
    await cash(1400).expect(200);
    await cash(1400).expect(409);

    const wrong = code === '000000' ? '000001' : '000000';
    await act(s.cashier, order.id, 'verify-pickup', { code: wrong }).expect(400);
    await act(s.cashier, order.id, 'mark-delivered').expect(409);
    const twice = await Promise.all([1, 2].map(() => act(s.cashier, order.id, 'verify-pickup', { code })));
    expect(twice.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await s.stock(p.variantId)).toEqual([3, 0, 0]);
    expect(await read(order.id)).toMatchObject({ orderStatus: 'COMPLETED', paymentStatus: 'PAID' });
    const log = (await s.buyer.get(api(`/orders/${order.id}/status-history`)).expect(200)).body.data;
    expect(log.map((h: { newStatus: string }) => h.newStatus)).toEqual([
      'PENDING_BRANCH_CONFIRMATION', 'CONFIRMED', 'PROCESSING', 'READY_FOR_PICKUP', 'COMPLETED',
    ]);
    await s.buyer2.get(api(`/orders/${order.id}`)).expect(404);
    expect(JSON.stringify(await read(order.id))).not.toContain('codeHash');
  });

  it('blocks a pickup code after five wrong tries, and when it has expired', async () => {
    const p = await s.product('Guess', 100, 5);
    const order = await place(pickup(p.variantId));
    await act(s.cashier, order.id, 'confirm').expect(200);
    await setStatus(order.id, 'PROCESSING').expect(200);
    await setStatus(order.id, 'READY_FOR_PICKUP').expect(200);
    await s.cashier.post(api(`/payments/${order.payments[0].id}/record-cash`)).send({ amount: 100 }).expect(200);
    const get = async () => (await act(s.buyer, order.id, 'pickup-code/resend').expect(200)).body.data.code;
    let code = await get();
    const wrong = code === '111111' ? '222222' : '111111';
    for (let i = 0; i < 5; i += 1) {
      await act(s.cashier, order.id, 'verify-pickup', { code: wrong }).expect(400);
    }
    await act(s.cashier, order.id, 'verify-pickup', { code }).expect(409);
    code = await get();
    await prisma.pickupVerification.update({
      where: { orderId: order.id }, data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await act(s.cashier, order.id, 'verify-pickup', { code }).expect(409);
    code = await get();
    await act(s.cashier, order.id, 'verify-pickup', { code }).expect(200);
  });

  it('rejects with a reason and releases stock; customers cannot cancel after confirmation', async () => {
    const p = await s.product('Rejected', 100, 5);
    const first = await place(pickup(p.variantId, 3));
    await act(s.cashier, first.id, 'reject').expect(400);
    await act(s.cashier, first.id, 'reject', { reason: 'Damaged in store' }).expect(200);
    expect(await s.stock(p.variantId)).toEqual([5, 0, 0]);
    const second = await place(pickup(p.variantId, 1));
    await act(s.cashier, second.id, 'confirm').expect(200);
    await act(s.buyer, second.id, 'cancel').expect(409);
    await act(s.cashier, second.id, 'cancel', { reason: 'Customer called' }).expect(403);
    await act(s.manager, second.id, 'cancel', { reason: 'Customer called' }).expect(200);
    const third = await place(pickup(p.variantId, 1));
    await act(s.buyer, third.id, 'cancel').expect(200);
    expect(await s.stock(p.variantId)).toEqual([5, 0, 0]);
  });

  it('picks a delivery branch by city and stock, adds the fee, and takes COD', async () => {
    const p = await s.product('Delivered', 1000, 5);
    const address = async (city: string) =>
      (
        await s.buyer.post(api('/me/addresses')).send({
          recipientName: 'Buyer', phone: '01700000000', line1: 'Road 1, House 2', city,
        }).expect(201)
      ).body.data.id;
    const body = (addressId: string, quantity = 1) => ({
      fulfillmentType: 'DELIVERY', addressId, paymentMethod: 'COD',
      items: [{ variantId: p.variantId, quantity }],
    });
    const dhaka = await address('dhaka');
    await checkout(body(await address('Khulna'))).expect(409); // B serves it but has no stock
    await checkout(body(await address('Sylhet'))).expect(409); // nobody serves it
    await checkout(body(dhaka, 6)).expect(409);
    await checkout(body(dhaka), key(), s.buyer2).expect(404); // someone else's address
    const order = await place(body(dhaka));
    expect(order).toMatchObject({ branchId: s.a.id, deliveryCharge: '60.00', grandTotal: '1060.00' });
    await act(s.cashier, order.id, 'confirm').expect(200);
    await setStatus(order.id, 'PROCESSING').expect(200);
    await setStatus(order.id, 'OUT_FOR_DELIVERY').expect(200);
    await act(s.cashier, order.id, 'mark-delivered').expect(200);
    expect(await read(order.id)).toMatchObject({ orderStatus: 'COMPLETED', paymentStatus: 'PENDING' });
    await s.cashier.post(api(`/payments/${order.payments[0].id}/record-cash`)).send({ amount: 1060 }).expect(200);
    expect((await read(order.id)).paymentStatus).toBe('PAID');

    const lost = await place(body(dhaka));
    await act(s.cashier, lost.id, 'confirm').expect(200);
    await setStatus(lost.id, 'PROCESSING').expect(200);
    await setStatus(lost.id, 'OUT_FOR_DELIVERY').expect(200);
    await act(s.cashier, lost.id, 'record-delivery-failure', { reason: 'Nobody home' }).expect(200);
    expect(await s.stock(p.variantId)).toEqual([4, 0, 0]);
  });

  it('uses the saved cart once, and a retry returns the same order', async () => {
    const p = await s.product('Carted', 100, 5);
    const profile = await prisma.customerProfile.findFirstOrThrow({ where: { user: { name: 'buyer' } } });
    await prisma.cart.create({
      data: {
        businessId: s.business.id, customerId: profile.id,
        cartItems: { create: { variantId: p.variantId, quantity: 2 } },
      },
    });
    const { items: _items, ...body } = pickup(p.variantId);
    const k = key();
    const first = await checkout(body, k).expect(201);
    const retry = await checkout(body, k).expect(200);
    expect(retry.body.data.id).toBe(first.body.data.id);
    await checkout(body).expect(400); // the cart is empty now
    expect(await s.stock(p.variantId)).toEqual([5, 2, 0]);
    // Another customer using the same key gets their own order.
    const other = await checkout(pickup(p.variantId), k, s.buyer2).expect(201);
    expect(other.body.data.id).not.toBe(first.body.data.id);
  });

  it('lists only permitted orders', async () => {
    const list = async (who: Agent, query = {}) =>
      (await who.get(api('/orders')).query(query).expect(200)).body;
    expect((await list(s.cashier)).meta.dataCount).toBeGreaterThan(5);
    expect((await list(s.staffB)).meta.dataCount).toBe(0);
    expect((await list(s.staffB, { branchId: s.a.id })).meta.dataCount).toBe(0);
    expect((await list(s.stranger)).meta.dataCount).toBe(0);
    const pos = (await list(s.admin, { source: 'POS', status: 'COMPLETED' })).data;
    expect(pos.every((o: { source: string }) => o.source === 'POS')).toBe(true);
    await s.buyer.get(api('/orders')).expect(403);
  });
});

describe('online payment', () => {
  const secret = 'test-mock-payment-secret';
  const hook = (body: string, signature = sign(body, secret), provider = 'mock') =>
    request(app).post(api(`/payments/webhook/${provider}`))
      .set('Content-Type', 'application/json').set('Stripe-Signature', signature).send(body);
  const event = (
    intent: { paymentId: string; reference: string },
    amount: number,
    over: Record<string, unknown> = {},
    type = 'checkout.session.completed',
  ) =>
    JSON.stringify({
      id: `evt_${key()}`,
      type,
      data: {
        object: {
          id: intent.reference, client_reference_id: intent.paymentId, payment_status: 'paid',
          amount_total: amount * 100, currency: 'bdt', ...over,
        },
      },
    });
  const start = async (price = 500) => {
    const p = await s.product('Online', price, 5);
    const order = await place(pickup(p.variantId, 1, 'ONLINE'));
    const res = await s.buyer.post(api('/payments/create-intent')).send({ orderId: order.id });
    expect(res.status).toBe(200);
    return { p, order, intent: res.body.data };
  };

  it('is paid only by a correctly signed event that matches the payment', async () => {
    const { order, intent } = await start();
    const again = await s.buyer.post(api('/payments/create-intent')).send({ orderId: order.id });
    expect(again.body.data.paymentId).toBe(intent.paymentId);
    await s.buyer2.post(api('/payments/create-intent')).send({ orderId: order.id }).expect(404);
    await act(s.cashier, order.id, 'confirm').expect(409); // unpaid
    await s.admin.post(api(`/payments/${intent.paymentId}/record-cash`)).send({ amount: 500 }).expect(403);

    const good = event(intent, 500);
    await hook(good, sign(good, 'wrong-secret')).expect(400);
    await hook(good, sign(good, secret, Math.floor(Date.now() / 1000) - 3600)).expect(400);
    await hook(good.replace('50000', '50001'), sign(good, secret)).expect(400);
    await hook(good, 'garbage').expect(400);
    await hook(good, sign(good, secret), 'stripe').expect(404); // not configured
    await hook(event(intent, 5)).expect(200); // signed, but the wrong amount
    await hook(event(intent, 500, { currency: 'usd' })).expect(200);
    await hook(event(intent, 500, { id: 'mock_other' })).expect(200);
    await hook(event(intent, 500, { payment_status: 'unpaid' })).expect(200);
    expect((await read(order.id)).paymentStatus).toBe('PENDING');

    const all = await Promise.all([1, 2, 3].map(() => hook(good)));
    expect(all.map((r) => r.status)).toEqual([200, 200, 200]);
    expect((await read(order.id)).paymentStatus).toBe('PAID');
    const id = `mock:${JSON.parse(good).id}`;
    expect(await prisma.paymentEvent.count({ where: { providerEventId: id } })).toBe(1);
    expect(
      await prisma.auditLog.count({ where: { entityId: intent.paymentId, action: 'PAYMENT_PAID' } }),
    ).toBe(1);
    await hook(event(intent, 500, {}, 'checkout.session.expired')).expect(200);
    expect((await read(order.id)).paymentStatus).toBe('PAID'); // a late failure changes nothing
    await act(s.cashier, order.id, 'confirm').expect(200);
  });

  it('opens a refund when a paid order is rejected, and finishes it', async () => {
    const { p, order, intent } = await start();
    await hook(event(intent, 500)).expect(200);
    await act(s.cashier, order.id, 'reject', { reason: 'Out of stock' }).expect(200);
    expect((await read(order.id)).paymentStatus).toBe('REFUND_PENDING');
    expect(await s.stock(p.variantId)).toEqual([5, 0, 0]);
    const refund = await prisma.refund.findFirstOrThrow({ where: { orderId: order.id } });
    expect(refund.amount.toFixed(2)).toBe('500.00');
    await s.manager.post(api(`/refunds/${refund.id}/approve`)).expect(403);
    await s.admin.post(api(`/refunds/${refund.id}/approve`)).expect(200);
    await s.admin.post(api(`/refunds/${refund.id}/process`)).expect(200);
    expect((await read(order.id)).paymentStatus).toBe('REFUNDED');
  });

  it('can be retried after a failed attempt', async () => {
    const { order, intent } = await start();
    await hook(event(intent, 500, {}, 'checkout.session.expired')).expect(200);
    expect((await read(order.id)).paymentStatus).toBe('FAILED');
    const retry = await s.buyer.post(api('/payments/create-intent')).send({ orderId: order.id }).expect(200);
    expect(retry.body.data.paymentId).not.toBe(intent.paymentId);
    await hook(event(retry.body.data, 500)).expect(200);
    expect((await read(order.id)).paymentStatus).toBe('PAID');
    await hook(event(intent, 500)).expect(200); // the first attempt succeeds late: paid twice
    expect(await prisma.refund.count({ where: { orderId: order.id } })).toBe(1);
  });

  it('expires unpaid orders once, and refunds money that arrives later', async () => {
    const { p, order, intent } = await start();
    const waiting = await start();
    await hook(event(waiting.intent, 500)).expect(200); // paid orders get a new deadline
    const past = { expiresAt: new Date(Date.now() - 1000) };
    await prisma.stockReservation.updateMany({ where: { orderId: order.id }, data: past });
    const runs = await Promise.all([OrderService.expireOverdue(), OrderService.expireOverdue()]);
    expect(runs[0] + runs[1]).toBe(1);
    expect(await OrderService.expireOverdue()).toBe(0);
    expect((await read(order.id)).orderStatus).toBe('EXPIRED');
    expect((await read(waiting.order.id)).orderStatus).toBe('PENDING_BRANCH_CONFIRMATION');
    expect(await s.stock(p.variantId)).toEqual([5, 0, 0]);
    await s.buyer.post(api('/payments/create-intent')).send({ orderId: order.id }).expect(409);
    await hook(event(intent, 500)).expect(200);
    expect((await read(order.id)).paymentStatus).toBe('REFUND_PENDING');
  });
});

describe('returns after an offer', () => {
  it('refunds what was paid for the line, and nothing for an unpaid order', async () => {
    const a = await s.product('Offer line', 1000, 5);
    const b = await s.product('Full line', 1000, 5);
    await prisma.offer.create({
      data: {
        businessId: s.business.id, productId: a.productId, title: 'Half', status: 'ACTIVE',
        discountType: 'PERCENT', discountValue: 50, startsAt: new Date(Date.now() - 1000),
        endsAt: new Date(Date.now() + 60_000), createdById: s.owner.id,
      },
    });
    const run = async (paid: boolean) => {
      const order = await place({
        ...pickup(a.variantId),
        items: [a, b].map(({ variantId }) => ({ variantId, quantity: 1 })),
      });
      expect(order.grandTotal).toBe('1500.00');
      await prisma.order.update({
        where: { id: order.id }, data: { orderStatus: 'COMPLETED', completedAt: new Date() },
      });
      if (paid) await prisma.payment.updateMany({ where: { orderId: order.id }, data: { status: 'PAID' } });
      const line = order.items.find((i: { variantId: string }) => i.variantId === b.variantId);
      const items = [{ orderItemId: line.id, quantity: 1 }];
      const ret = (await s.buyer.post(api('/returns')).send({ orderId: order.id, reason: 'Too big', items }).expect(201)).body.data;
      await s.cashier.post(api(`/returns/${ret.id}/inspect`)).send({ items: [{ orderItemId: line.id, condition: 'SELLABLE' }] }).expect(200);
      await s.manager.post(api(`/returns/${ret.id}/approve`)).expect(200);
      expect(await prisma.inventoryLedgerEntry.count({ where: { referenceId: ret.id, movementType: 'RETURN' } })).toBe(1);
      return prisma.refund.findMany({ where: { orderId: order.id } });
    };
    const [refund] = await run(true);
    expect(refund?.amount.toFixed(2)).toBe('1000.00');
    expect(await run(false)).toHaveLength(0);
  });
});
