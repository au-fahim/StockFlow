import status from 'http-status';
import type z from 'zod';
import { type Branch, type CustomerAddress, Prisma } from '../../../generated/prisma/client';
import { afterCommit } from '../../lib/afterCommit';
import { prisma } from '../../lib/prisma';
import { emitEvent } from '../../lib/realtime';
import AppError from '../../utils/appError';
import { storeBusiness } from '../../utils/store';
import { CustomerService } from '../customers/customer.service';
import { InventoryService } from '../inventory/inventory.service';
import { NotificationService } from '../notifications/notification.service';
import { OrderService } from '../orders/order.service';
import {
  type IPricedLine,
  inStock,
  linesView,
  numberSetting,
  priceLines,
  totalsOf,
  totalsView,
} from '../orders/pricing';
import type { checkoutSchema } from './checkout.validation';

type TCheckout = z.infer<typeof checkoutSchema>;

const UNPAID_ONLINE_MINUTES = 30;
const WAITING_FOR_BRANCH_MINUTES = 24 * 60;

const conflict = (message: string) => new AppError(status.CONFLICT, message);

/** `deliveryCoverage` is `{ "cities": ["Dhaka"] }`. A branch without it delivers everywhere. */
function coverage(branch: Branch, city: string): 'listed' | 'anywhere' | 'none' {
  const cities = (branch.deliveryCoverage as { cities?: unknown } | null)?.cities;
  if (!Array.isArray(cities)) return 'anywhere';
  const wanted = city.trim().toLowerCase();
  return cities.some((c) => String(c).trim().toLowerCase() === wanted) ? 'listed' : 'none';
}

/** Items come from the request, or from the customer's saved cart when none are sent. */
async function readItems(customerId: string, payload: TCheckout) {
  if (payload.items) return { items: payload.items, cartId: null };
  const cart = await prisma.cart.findFirst({
    where: { customerId, status: 'ACTIVE' },
    include: { cartItems: true },
  });
  if (!cart?.cartItems.length) throw new AppError(status.BAD_REQUEST, 'Your cart is empty');
  return { items: cart.cartItems, cartId: cart.id };
}

/** Delivery: a branch that serves the city and has everything, with the most spare stock. */
async function deliveryBranch(businessId: string, city: string, items: TCheckout['items'] & {}) {
  const branches = await prisma.branch.findMany({
    where: { businessId, status: 'ACTIVE', deletedAt: null },
    orderBy: { createdAt: 'asc' },
  });
  const serving = branches.filter((b) => coverage(b, city) !== 'none');
  if (!serving.length) throw conflict('We do not deliver to this city yet');
  const options: { branch: Branch; lines: IPricedLine[]; score: number }[] = [];
  for (const branch of serving) {
    const lines = await priceLines(businessId, branch.id, items).catch((error) => {
      if (error instanceof AppError) return null; // not every product is sold here
      throw error;
    });
    if (!lines || !inStock(lines)) continue;
    const spare = Math.min(...lines.map((l) => l.available - l.quantity));
    options.push({ branch, lines, score: spare + (coverage(branch, city) === 'listed' ? 1e9 : 0) });
  }
  const best = options.sort((a, b) => b.score - a.score)[0];
  if (!best) throw conflict('No branch has all of these items in stock');
  return best;
}

const snapshot = ({ id: _id, customerId: _customer, isDefault: _default, ...a }: CustomerAddress) =>
  a as Prisma.InputJsonObject;

async function prepare(userId: string, payload: TCheckout) {
  const business = await storeBusiness();
  const customer = await CustomerService.ownProfile(userId);
  const { items, cartId } = await readItems(customer.id, payload);
  if (payload.fulfillmentType === 'PICKUP') {
    const branch = await prisma.branch.findFirst({
      where: { id: payload.branchId, businessId: business.id, status: 'ACTIVE', deletedAt: null },
    });
    if (!branch) throw new AppError(status.NOT_FOUND, 'Branch not found');
    const lines = await priceLines(business.id, branch.id, items);
    return { customer, cartId, branch, lines, address: null, totals: totalsOf(lines) };
  }
  const address = await CustomerService.ownAddress(userId, payload.addressId);
  const { branch, lines } = await deliveryBranch(business.id, address.city, items);
  const deliveryCharge = new Prisma.Decimal(numberSetting(business.settings, 'deliveryFee', 0));
  return { customer, cartId, branch, lines, address, totals: totalsOf(lines, { deliveryCharge }) };
}

const quote = async (userId: string, payload: TCheckout) => {
  const { branch, lines, totals } = await prepare(userId, payload);
  return {
    branch: { id: branch.id, name: branch.name, address: branch.address },
    canCheckout: inStock(lines),
    items: linesView(lines),
    ...totalsView(totals),
    currency: 'BDT',
  };
};

const place = async (userId: string, payload: TCheckout, key: string) => {
  const idempotencyKey = `WEB:${userId}:${key}`;
  // Look first: after a successful checkout the saved cart is empty, but a retry must still work.
  const earlier = await OrderService.findByKey(idempotencyKey);
  if (earlier) return { order: OrderService.view(earlier), replayed: true };
  const { customer, cartId, branch, lines, address, totals } = await prepare(userId, payload);
  if (!inStock(lines)) throw conflict('Some items are no longer in stock');
  const minutes =
    payload.paymentMethod === 'ONLINE' ? UNPAID_ONLINE_MINUTES : WAITING_FOR_BRANCH_MINUTES;
  const { order, replayed } = await OrderService.createOrder(
    {
      businessId: branch.businessId,
      branchId: branch.id,
      source: 'ONLINE',
      fulfillmentType: payload.fulfillmentType,
      status: 'PENDING_BRANCH_CONFIRMATION',
      customerId: customer.id,
      lines,
      totals,
      payment: { method: payload.paymentMethod, collected: false },
      ...(address ? { address: { id: address.id, snapshot: snapshot(address) } } : {}),
      idempotencyKey,
      actor: { userId },
    },
    async (tx, row) => {
      const expiresAt = new Date(Date.now() + minutes * 60_000);
      await InventoryService.reserveForOrder(tx, row, lines, expiresAt);
      if (cartId) {
        const closed = await tx.cart.updateMany({
          where: { id: cartId, status: 'ACTIVE' },
          data: { status: 'CHECKED_OUT' },
        });
        if (!closed.count) throw conflict('This cart was already checked out');
      }
    },
  );
  if (!replayed) {
    await afterCommit(
      () =>
        InventoryService.stockChanged(
          order.businessId,
          order.branchId,
          lines.map((l) => l.variantId),
        ),
      () => emitEvent('order.created', { ...order, userId }, order.id, { source: 'ONLINE' }),
      async () =>
        NotificationService.notify(
          await NotificationService.branchUserIds(order.businessId, order.branchId),
          {
            businessId: order.businessId,
            branchId: order.branchId,
            type: 'ORDER',
            title: 'New order',
            message: `Order ${order.orderNumber} is waiting for confirmation`,
          },
        ),
    );
  }
  return { order: OrderService.view(order), replayed };
};

export const CheckoutService = { quote, place };
