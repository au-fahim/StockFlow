import { randomUUID } from 'node:crypto';
import httpStatus from 'http-status';
import { Prisma } from '../../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma';
import AppError from '../../utils/appError';
import { auditLog } from '../../utils/auditLog';
import { adjustBalances, lockBalances } from '../../utils/stock';
import { storeBusiness } from '../../utils/store';
import { CustomerService } from '../customers/customer.service';
import { DeliveryPolicyService } from '../delivery-policies/delivery-policy.service';
import { enabledProviders } from '../payments/gateway';
import { PAYMENT_HOLD_MS } from '../payments/online.service';
import type { TAddCartItem, TCheckout } from './commerce.validation';
import { planDelivery } from './deliveryBranch';

type Tx = Prisma.TransactionClient;
const notFound = (message: string) => new AppError(httpStatus.NOT_FOUND, message);
const conflict = (message: string) => new AppError(httpStatus.CONFLICT, message);
const badRequest = (message: string) => new AppError(httpStatus.BAD_REQUEST, message);

const OUT_OF_STOCK = 'Product out of stock from this branch, please try another branch';

const ownContext = async (userId: string) => {
  const [business, customer] = await Promise.all([storeBusiness(), CustomerService.ownProfile(userId)]);
  return { business, customer };
};

const ensureCart = (tx: Tx, businessId: string, customerId: string) => tx.cart.upsert({
  where: { businessId_customerId: { businessId, customerId } },
  create: { businessId, customerId },
  update: {},
});

const ensureWishlist = (tx: Tx, businessId: string, customerId: string) => tx.wishlist.upsert({
  where: { businessId_customerId: { businessId, customerId } },
  create: { businessId, customerId },
  update: {},
});

const ensureActiveBranch = async (tx: Tx, businessId: string, branchId: string) => {
  const branch = await tx.branch.findFirst({ where: { id: branchId, businessId, status: 'ACTIVE', deletedAt: null }, select: { id: true, name: true, code: true } });
  if (!branch) throw notFound('Active branch not found');
  return branch;
};

const findPurchasableVariants = async (tx: Tx, businessId: string, branchId: string, variantIds: string[]) => {
  const variants = await tx.productVariant.findMany({
    where: { id: { in: variantIds }, businessId, status: 'ACTIVE', deletedAt: null, product: { status: 'PUBLISHED', deletedAt: null, category: { status: 'ACTIVE', deletedAt: null }, branchProducts: { some: { branchId, status: 'ACTIVE', isAvailable: true } } } },
    include: { product: { include: { branchProducts: { where: { branchId, status: 'ACTIVE', isAvailable: true }, select: { priceOverride: true } } } }, inventoryBalances: { where: { branchId } } },
  });
  const byId = new Map(variants.map((variant) => [variant.id, variant]));
  return variantIds.map((variantId) => {
    const variant = byId.get(variantId);
    if (!variant) throw badRequest(OUT_OF_STOCK);
    const balance = variant.inventoryBalances[0];
    const quantityAvailable = balance ? Math.max(0, balance.quantityOnHand - balance.quantityReserved - balance.quantityDamaged) : 0;
    const price = variant.product.branchProducts[0]?.priceOverride ?? variant.basePrice;
    return { variant, balance, quantityAvailable, price };
  });
};

const findPurchasableVariant = async (tx: Tx, businessId: string, branchId: string, variantId: string) => {
  const [found] = await findPurchasableVariants(tx, businessId, branchId, [variantId]);
  if (!found) throw badRequest(OUT_OF_STOCK);
  return found;
};

const cartInclude = {
  branch: { select: { id: true, name: true, code: true } },
  items: {
    orderBy: [{ createdAt: 'asc' as const }, { id: 'asc' as const }],
    include: {
      variant: {
        include: {
          product: {
            include: {
              branchProducts: {
                where: { status: 'ACTIVE' as const, isAvailable: true },
                select: { branchId: true, priceOverride: true },
              },
            },
          },
          inventoryBalances: true,
        },
      },
    },
  },
};

const presentCart = async (tx: Tx, businessId: string, customerId: string) => {
  const cart = await ensureCart(tx, businessId, customerId);
  const full = await tx.cart.findUniqueOrThrow({ where: { id: cart.id }, include: cartInclude });
  return {
    id: full.id,
    branch: full.branch,
    items: full.items.map((item) => {
      const branchProduct = full.branchId ? item.variant.product.branchProducts.find((record) => record.branchId === full.branchId) : undefined;
      const balance = full.branchId ? item.variant.inventoryBalances.find((record) => record.branchId === full.branchId) : undefined;
      const price = branchProduct?.priceOverride ?? item.variant.basePrice;
      const availableQuantity = balance ? Math.max(0, balance.quantityOnHand - balance.quantityReserved - balance.quantityDamaged) : 0;
      return { id: item.id, variantId: item.variantId, productId: item.variant.productId, productName: item.variant.product.name, productSlug: item.variant.product.slug, sku: item.variant.product.sku, variantName: item.variant.variantName, attributes: item.variant.attributes, quantity: item.quantity, unitPrice: price, lineTotal: price.mul(item.quantity), quantityAvailable: full.branchId ? availableQuantity : null, inStock: full.branchId ? availableQuantity >= item.quantity : false };
    }),
  };
};

const getCart = async (userId: string) => {
  const { business, customer } = await ownContext(userId);
  return prisma.$transaction((tx) => presentCart(tx, business.id, customer.id));
};

const addCartItem = async (userId: string, input: TAddCartItem) => {
  const { business, customer } = await ownContext(userId);
  return prisma.$transaction(async (tx) => {
    await ensureActiveBranch(tx, business.id, input.branchId);
    const cart = await ensureCart(tx, business.id, customer.id);
    if (cart.branchId && cart.branchId !== input.branchId && await tx.cartItem.count({ where: { cartId: cart.id } }) > 0) throw conflict('Clear the cart before changing its branch');
    const resolved = await findPurchasableVariant(tx, business.id, input.branchId, input.variantId);
    if (resolved.quantityAvailable < input.quantity) throw conflict('Branch does not have enough available stock');
    await tx.cart.update({ where: { id: cart.id }, data: { branchId: input.branchId } });
    return tx.cartItem.upsert({ where: { cartId_variantId: { cartId: cart.id, variantId: input.variantId } }, create: { cartId: cart.id, variantId: input.variantId, quantity: input.quantity }, update: { quantity: input.quantity } });
  });
};

const updateCartItem = async (userId: string, itemId: string, quantity: number) => {
  const { business, customer } = await ownContext(userId);
  return prisma.$transaction(async (tx) => {
    const cart = await ensureCart(tx, business.id, customer.id);
    if (!cart.branchId) throw conflict('Select a branch by adding a cart item first');
    const item = await tx.cartItem.findFirst({ where: { id: itemId, cartId: cart.id }, select: { id: true, variantId: true } });
    if (!item) throw notFound('Cart item not found');
    const resolved = await findPurchasableVariant(tx, business.id, cart.branchId, item.variantId);
    if (resolved.quantityAvailable < quantity) throw conflict('Branch does not have enough available stock');
    return tx.cartItem.update({ where: { id: itemId }, data: { quantity } });
  });
};

const removeCartItem = async (userId: string, itemId: string) => {
  const { business, customer } = await ownContext(userId);
  const cart = await prisma.cart.findUnique({ where: { businessId_customerId: { businessId: business.id, customerId: customer.id } }, select: { id: true } });
  const item = cart ? await prisma.cartItem.findFirst({ where: { id: itemId, cartId: cart.id }, select: { id: true } }) : null;
  if (!item) throw notFound('Cart item not found');
  await prisma.cartItem.delete({ where: { id: item.id } });
  return { id: item.id };
};

const clearCart = async (userId: string) => {
  const { business, customer } = await ownContext(userId);
  const cart = await ensureCart(prisma, business.id, customer.id);
  await prisma.$transaction([prisma.cartItem.deleteMany({ where: { cartId: cart.id } }), prisma.cart.update({ where: { id: cart.id }, data: { branchId: null } })]);
  return { id: cart.id, items: [] };
};

const findWishlistVariant = async (tx: Tx, businessId: string, variantId: string) => {
  const variant = await tx.productVariant.findFirst({ where: { id: variantId, businessId, status: 'ACTIVE', deletedAt: null, product: { status: 'PUBLISHED', deletedAt: null, category: { status: 'ACTIVE', deletedAt: null } } }, select: { id: true, variantName: true, attributes: true, product: { select: { id: true, name: true, slug: true, sku: true } } } });
  if (!variant) throw badRequest('Product variant is unavailable');
  return variant;
};

const getWishlist = async (userId: string) => {
  const { business, customer } = await ownContext(userId);
  const wishlist = await ensureWishlist(prisma, business.id, customer.id);
  const result = await prisma.wishlist.findUniqueOrThrow({
    where: { id: wishlist.id },
    include: {
      items: {
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        include: { variant: { include: { product: { select: { id: true, name: true, slug: true, sku: true, status: true, deletedAt: true } } } } },
      },
    },
  });
  return { id: result.id, items: result.items.map((item) => ({ id: item.id, variantId: item.variantId, variantName: item.variant.variantName, attributes: item.variant.attributes, product: item.variant.product })) };
};

const addWishlistItem = async (userId: string, variantId: string) => {
  const { business, customer } = await ownContext(userId);
  return prisma.$transaction(async (tx) => {
    await findWishlistVariant(tx, business.id, variantId);
    const wishlist = await ensureWishlist(tx, business.id, customer.id);
    return tx.wishlistItem.upsert({ where: { wishlistId_variantId: { wishlistId: wishlist.id, variantId } }, create: { wishlistId: wishlist.id, variantId }, update: {} });
  });
};

const removeWishlistItem = async (userId: string, itemId: string) => {
  const { business, customer } = await ownContext(userId);
  const wishlist = await prisma.wishlist.findUnique({ where: { businessId_customerId: { businessId: business.id, customerId: customer.id } }, select: { id: true } });
  const item = wishlist ? await prisma.wishlistItem.findFirst({ where: { id: itemId, wishlistId: wishlist.id }, select: { id: true } }) : null;
  if (!item) throw notFound('Wishlist item not found');
  await prisma.wishlistItem.delete({ where: { id: item.id } });
  return { id: item.id };
};

const checkoutBranch = async (tx: Tx, businessId: string, cartBranchId: string | null, input: TCheckout) => {
  const branchId = input.branchId ?? cartBranchId;
  if (!branchId) throw badRequest('An active fulfillment branch is required');
  if (cartBranchId && branchId !== cartBranchId) throw conflict('Checkout branch must match the cart branch; clear the cart to switch branches');
  return ensureActiveBranch(tx, businessId, branchId);
};

/** Customers do not choose a branch for delivery. The cheapest branch that has everything and delivers to the address sends it. */
const findDeliveryBranch = async (tx: Tx, businessId: string, address: { city: string; region: string | null; postalCode: string | null }, lines: Array<{ variantId: string; quantity: number }>) => {
  const activeBranch = { status: 'ACTIVE' as const, deletedAt: null };
  const variants = await tx.productVariant.findMany({
    where: { id: { in: lines.map((line) => line.variantId) }, businessId, status: 'ACTIVE', deletedAt: null, product: { status: 'PUBLISHED', deletedAt: null, category: { status: 'ACTIVE', deletedAt: null } } },
    select: {
      id: true,
      basePrice: true,
      product: { select: { name: true, branchProducts: { where: { status: 'ACTIVE', isAvailable: true, branch: activeBranch }, select: { branchId: true, priceOverride: true } } } },
      inventoryBalances: { select: { branchId: true, quantityOnHand: true, quantityReserved: true, quantityDamaged: true } },
    },
  });
  const byId = new Map(variants.map((variant) => [variant.id, variant]));
  const plan = planDelivery(lines.map((line) => {
    const variant = byId.get(line.variantId);
    if (!variant) throw badRequest('A product in your bag is no longer sold. Please remove it to continue.');
    return {
      name: variant.product.name,
      quantity: line.quantity,
      offers: variant.product.branchProducts.map(({ branchId, priceOverride }) => {
        const balance = variant.inventoryBalances.find((item) => item.branchId === branchId);
        return { branchId, free: balance ? Math.max(0, balance.quantityOnHand - balance.quantityReserved - balance.quantityDamaged) : 0, price: (priceOverride ?? variant.basePrice).toNumber() };
      }),
    };
  }));
  if (plan.problem) throw conflict(plan.problem);
  const options: Array<{ branchId: string; total: number; spare: number }> = [];
  for (const { branchId, subtotal, spare } of plan.branches) {
    try {
      const { fee } = await DeliveryPolicyService.resolveDeliveryFee(businessId, branchId, address, tx);
      options.push({ branchId, total: subtotal + fee.toNumber(), spare });
    } catch (error) {
      if (!(error instanceof AppError)) throw error;
    }
  }
  const [best] = options.sort((left, right) => left.total - right.total || right.spare - left.spare || left.branchId.localeCompare(right.branchId));
  if (!best) throw badRequest('Delivery is not available for this address');
  return best.branchId;
};

const quoteFor = async (tx: Tx, businessId: string, customerId: string, cart: { branchId: string | null; items: Array<{ variantId: string; quantity: number }> }, input: TCheckout) => {
  let address: { id: string; recipientName: string; phone: string; line1: string; line2: string | null; city: string; region: string | null; postalCode: string | null } | null = null;
  if (input.paymentMethod === 'ONLINE' && !enabledProviders().length) throw badRequest('Online payment is not available');
  let deliveryCharge = new Prisma.Decimal(0);
  let deliveryPolicy: { policyId: string; name: string } | null = null;
  if (input.fulfillmentType === 'DELIVERY') {
    if (!input.addressId) throw badRequest('Delivery address is required');
    address = await tx.customerAddress.findFirst({ where: { id: input.addressId, customerId }, select: { id: true, recipientName: true, phone: true, line1: true, line2: true, city: true, region: true, postalCode: true } });
    if (!address) throw notFound('Customer address not found');
  }
  const branchId = input.branchId ?? cart.branchId ?? (address ? await findDeliveryBranch(tx, businessId, address, cart.items) : undefined);
  const branch = await checkoutBranch(tx, businessId, cart.branchId, { ...input, branchId });
  if (address) {
    const resolvedPolicy = await DeliveryPolicyService.resolveDeliveryFee(businessId, branch.id, address, tx);
    deliveryCharge = resolvedPolicy.fee;
    deliveryPolicy = { policyId: resolvedPolicy.policyId, name: resolvedPolicy.name };
  }
  const resolved = await findPurchasableVariants(tx, businessId, branch.id, cart.items.map((line) => line.variantId));
  const items = resolved.map(({ variant, price, quantityAvailable }, index) => {
    const quantity = cart.items[index]?.quantity ?? 0;
    return { variantId: variant.id, productName: variant.product.name, sku: variant.product.sku, variantName: variant.variantName, quantity, unitPrice: price, lineTotal: price.mul(quantity), quantityAvailable, available: quantityAvailable >= quantity };
  });
  const cents = items.reduce((sum, line) => sum + Math.round(line.unitPrice.toNumber() * 100) * line.quantity, 0);
  const subtotal = new Prisma.Decimal(cents).div(100);
  return { branch, address, deliveryPolicy, fulfillmentType: input.fulfillmentType, paymentMethod: input.paymentMethod, items, subtotal, discountTotal: new Prisma.Decimal(0), deliveryCharge, grandTotal: subtotal.add(deliveryCharge), valid: items.length > 0 && items.every((line) => line.available) };
};

/** Items sent with the request are used as they are; without them the saved cart is used. */
const getCartForCheckout = async (tx: Tx, businessId: string, customerId: string, input: TCheckout) => {
  if (input.items) return { id: null, branchId: null, items: input.items };
  const cart = await tx.cart.findUnique({ where: { businessId_customerId: { businessId, customerId } }, include: { items: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] } } });
  if (!cart || !cart.items.length) throw badRequest('Cart is empty');
  return cart;
};

const quoteCheckout = async (userId: string, input: TCheckout) => {
  const { business, customer } = await ownContext(userId);
  return quoteFor(prisma, business.id, customer.id, await getCartForCheckout(prisma, business.id, customer.id, input), input);
};

const checkout = async (userId: string, input: TCheckout, idempotencyKey: string) => {
  const { business, customer } = await ownContext(userId);
  const existing = await prisma.order.findUnique({ where: { idempotencyKey }, include: { items: true, payments: true } });
  if (existing) {
    if (existing.businessId === business.id && existing.customerId === customer.id && existing.source === 'ONLINE') return existing;
    throw conflict('Idempotency key has already been used');
  }
  try {
    return await prisma.$transaction(async (tx) => {
      const duplicate = await tx.order.findUnique({ where: { idempotencyKey }, include: { items: true, payments: true } });
      if (duplicate) {
        if (duplicate.businessId === business.id && duplicate.customerId === customer.id && duplicate.source === 'ONLINE') return duplicate;
        throw conflict('Idempotency key has already been used');
      }
      const cart = await getCartForCheckout(tx, business.id, customer.id, input);
      const quote = await quoteFor(tx, business.id, customer.id, cart, input);
      if (!quote.valid) throw conflict(OUT_OF_STOCK);
      const variantIds = cart.items.map((item) => item.variantId);
      const balanceByVariant = await lockBalances(tx, quote.branch.id, variantIds);
      const found = await findPurchasableVariants(tx, business.id, quote.branch.id, variantIds);
      const resolved = found.map((item, index) => ({ ...item, variantId: item.variant.id, quantity: cart.items[index]?.quantity ?? 0 }));
      for (const item of resolved) {
        const balance = balanceByVariant.get(item.variantId);
        if (!balance || balance.quantityOnHand - balance.quantityReserved - balance.quantityDamaged < item.quantity) throw conflict('Branch stock changed; review the cart and try again');
      }
      const payUntil = input.paymentMethod === 'ONLINE' ? new Date(Date.now() + PAYMENT_HOLD_MS) : null;
      const lines = resolved.map(({ variant, quantity, price }) => ({ variantId: variant.id, productNameSnapshot: variant.product.name, skuSnapshot: variant.product.sku, variantSnapshot: { variantName: variant.variantName, attributes: variant.attributes ?? null, barcode: variant.barcode }, unitPrice: price, quantity, discount: new Prisma.Decimal(0) }));
      const order = await tx.order.create({
        data: {
          businessId: business.id,
          orderNumber: `WEB-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 8).toUpperCase()}`,
          source: 'ONLINE',
          customerId: customer.id,
          branchId: quote.branch.id,
          fulfillmentType: input.fulfillmentType,
          fulfillmentDetails: quote.address ? quote.address as Prisma.InputJsonValue : Prisma.DbNull,
          orderStatus: 'PENDING_BRANCH_CONFIRMATION',
          subtotal: quote.subtotal,
          discountTotal: quote.discountTotal,
          deliveryCharge: quote.deliveryCharge,
          grandTotal: quote.grandTotal,
          idempotencyKey,
          placedAt: new Date(),
          items: { createMany: { data: lines } },
          statusHistory: { create: { fromStatus: null, toStatus: 'PENDING_BRANCH_CONFIRMATION', actorUserId: userId, reason: 'Online checkout completed' } },
          payments: { create: { businessId: business.id, method: input.paymentMethod, status: 'PENDING', amount: quote.grandTotal, idempotencyKey: `checkout:${idempotencyKey}` } },
        },
        include: { items: true, payments: true, branch: { select: { id: true, name: true, code: true } } },
      });
      await adjustBalances(tx, quote.branch.id, resolved.map((item) => ({ variantId: item.variantId, reserved: item.quantity })));
      await tx.stockReservation.createMany({ data: resolved.map((item) => ({ orderId: order.id, branchId: quote.branch.id, variantId: item.variantId, quantity: item.quantity, status: 'ACTIVE' as const, expiresAt: payUntil })) });
      await tx.inventoryLedgerEntry.createMany({ data: resolved.map((item) => ({ businessId: business.id, branchId: quote.branch.id, variantId: item.variantId, movementType: 'ORDER_RESERVATION' as const, quantityDelta: 0, referenceType: 'Order', referenceId: order.id, actorId: userId })) });
      if (cart.id) await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      await auditLog(tx, { businessId: business.id, branchId: quote.branch.id, actorUserId: userId, action: 'ONLINE_ORDER_CREATED', entityType: 'Order', entityId: order.id, metadata: { orderNumber: order.orderNumber, total: quote.grandTotal.toFixed(2), itemCount: lines.length, reservationExpiry: payUntil?.toISOString() ?? null } });
      return order;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const duplicate = await prisma.order.findUnique({ where: { idempotencyKey }, include: { items: true, payments: true } });
      if (duplicate?.businessId === business.id && duplicate.customerId === customer.id && duplicate.source === 'ONLINE') return duplicate;
      throw conflict('Idempotency key has already been used');
    }
    throw error;
  }
};

export const CommerceService = { getCart, addCartItem, updateCartItem, removeCartItem, clearCart, getWishlist, addWishlistItem, removeWishlistItem, quoteCheckout, checkout };
