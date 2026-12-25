import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { io as connect, type Socket } from 'socket.io-client';
import { afterAll, beforeAll, expect, it } from 'vitest';
import app from '../src/app';
import { prisma } from '../src/app/lib/prisma';
import { refreshUserRooms, startRealtime } from '../src/app/lib/realtime';
import { type Agent, api, createStore, emptyDatabase, key, type Store } from './helpers/store';

let s: Store;
let url: string;
const server = createServer(app);
const sockets: Socket[] = [];
let io: ReturnType<typeof startRealtime>;

beforeAll(async () => {
  await emptyDatabase();
  s = await createStore();
  io = startRealtime(server);
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}, 60_000);
afterAll(async () => {
  for (const socket of sockets) socket.close();
  await io.close();
  await prisma.$disconnect();
});

async function listen(who: Agent) {
  const { token } = (await who.get(api('/auth/socket-token')).expect(200)).body.data;
  const socket = connect(url, { auth: { token }, transports: ['websocket'], reconnection: false });
  sockets.push(socket);
  const got: { type: string; branchId: string }[] = [];
  socket.onAny((name, payload) => name !== 'notification.created' && got.push(payload));
  await new Promise<void>((done, fail) => {
    socket.on('connect', done);
    socket.on('connect_error', fail);
  });
  return { socket, got };
}
const settle = () => new Promise((done) => setTimeout(done, 300));

it('sends branch events only to the people who may see that branch', async () => {
  await expect(
    new Promise((_done, fail) => {
      const bad = connect(url, { auth: { token: 'x' }, transports: ['websocket'], reconnection: false });
      sockets.push(bad);
      bad.on('connect_error', fail);
    }),
  ).rejects.toThrow('unauthorized');

  const [admin, cashier, staffB, stranger, buyer] = await Promise.all(
    [s.admin, s.cashier, s.staffB, s.stranger, s.buyer].map(listen),
  );
  for (const room of [`branch:${s.a.id}`, `business:${s.business.id}`]) {
    staffB!.socket.emit('join', room); // clients cannot choose rooms
  }
  const { variantId } = await s.product('Live', 100, 5);
  await s.buyer.post(api('/checkout')).set('Idempotency-Key', key()).send({
    fulfillmentType: 'PICKUP', branchId: s.a.id, paymentMethod: 'PAY_AT_PICKUP',
    items: [{ variantId, quantity: 1 }],
  }).expect(201);
  await settle();
  const types = (x: typeof admin) => x!.got.map((e) => e.type).sort();
  expect(types(admin)).toEqual(['inventory.updated', 'order.created']);
  expect(types(cashier)).toEqual(['inventory.updated', 'order.created']);
  expect(types(buyer)).toEqual(['order.created']);
  expect(types(staffB)).toEqual([]);
  expect(types(stranger)).toEqual([]);

  // Access that ends stops the events, without waiting for a new login.
  const cashierUser = await prisma.user.findFirstOrThrow({ where: { name: 'cashier' } });
  await prisma.branchAssignment.updateMany({
    where: { businessMemberId: s.cashierMember.id }, data: { status: 'ENDED' },
  });
  await refreshUserRooms(cashierUser.id);
  const sale = { branchId: s.a.id, items: [{ variantId, quantity: 1 }], payment: { method: 'CASH', amount: 100 } };
  await s.admin.post(api('/pos/orders')).set('Idempotency-Key', key()).send(sale).expect(201);
  await settle();
  expect(types(admin)).toHaveLength(4);
  expect(types(cashier)).toHaveLength(2);

  await prisma.session.updateMany({ where: { userId: cashierUser.id }, data: { revokedAt: new Date() } });
  await refreshUserRooms(cashierUser.id);
  await settle();
  expect(cashier!.socket.connected).toBe(false);
});
