import status from 'http-status';
import type z from 'zod';
import { Prisma } from '../../../generated/prisma/client';
import { requireBranchPermission } from '../../lib/access';
import { afterCommit } from '../../lib/afterCommit';
import { prisma } from '../../lib/prisma';
import { emitEvent } from '../../lib/realtime';
import type { IAuthUser } from '../../middlewares/auth';
import AppError from '../../utils/appError';
import { InventoryService } from '../inventory/inventory.service';
import { OrderService } from '../orders/order.service';
import {
  findSellable,
  type ISellable,
  inStock,
  linesView,
  numberSetting,
  priceLines,
  totalsOf,
  totalsView,
} from '../orders/pricing';
import type { cartSchema, saleSchema } from './pos.validation';

/** Used when the business has no `maxPosDiscountPercent` in its settings. */
const DEFAULT_MAX_DISCOUNT_PERCENT = 10;

const posBranch = async (auth: IAuthUser, branchId: string) => {
  const access = await requireBranchPermission(auth, 'pos.use', branchId);
  if (access.branch.status !== 'ACTIVE') {
    throw new AppError(status.CONFLICT, 'This branch is not active');
  }
  return access;
};

const productView = (p: ISellable) => ({
  ...p,
  unitPrice: p.unitPrice.toFixed(2),
  unitDiscount: p.unitDiscount.toFixed(2),
});

const search = async (auth: IAuthUser, branchId: string, term: string) => {
  const { branch } = await posBranch(auth, branchId);
  const contains = { contains: term, mode: 'insensitive' as const };
  const rows = await findSellable(
    branch.businessId,
    branchId,
    term
      ? {
          OR: [
            { barcode: term },
            { variantName: contains },
            { product: { OR: [{ name: contains }, { sku: contains }] } },
          ],
        }
      : {},
    30,
  );
  return rows.map(productView);
};

const byBarcode = async (auth: IAuthUser, branchId: string, barcode: string) => {
  const { branch } = await posBranch(auth, branchId);
  const [row] = await findSellable(branch.businessId, branchId, { barcode });
  if (!row) throw new AppError(status.NOT_FOUND, 'No product with this barcode at this branch');
  return productView(row);
};

const priceCart = async (businessId: string, branchId: string, cart: z.infer<typeof cartSchema>) => {
  const lines = await priceLines(businessId, branchId, cart.items);
  const before = totalsOf(lines).grandTotal;
  let extraDiscount = new Prisma.Decimal(0);
  if (cart.discount) {
    const { type, value } = cart.discount;
    extraDiscount = (type === 'FIXED' ? new Prisma.Decimal(value) : before.mul(value).div(100))
      .toDecimalPlaces(2);
    const { settings } = await prisma.business.findUniqueOrThrow({ where: { id: businessId } });
    const limit = numberSetting(settings, 'maxPosDiscountPercent', DEFAULT_MAX_DISCOUNT_PERCENT);
    if (extraDiscount.gt(before) || extraDiscount.gt(before.mul(limit).div(100))) {
      throw new AppError(status.CONFLICT, `The discount limit is ${limit}%`);
    }
  }
  return { lines, totals: totalsOf(lines, { extraDiscount }) };
};

const validateCart = async (
  auth: IAuthUser,
  branchId: string,
  cart: z.infer<typeof cartSchema>,
) => {
  const { branch } = await posBranch(auth, branchId);
  const { lines, totals } = await priceCart(branch.businessId, branchId, cart);
  return { valid: inStock(lines), items: linesView(lines), ...totalsView(totals) };
};

const sell = async (auth: IAuthUser, payload: z.infer<typeof saleSchema>, key: string) => {
  const { branch, member } = await posBranch(auth, payload.branchId);
  const idempotencyKey = `POS:${member.id}:${key}`;
  const earlier = await OrderService.findByKey(idempotencyKey);
  if (earlier) return { order: OrderService.view(earlier), replayed: true };
  const { lines, totals } = await priceCart(branch.businessId, branch.id, payload);
  // The cashier must have taken the amount that the server calculated.
  if (!totals.grandTotal.equals(payload.payment.amount)) {
    const total = totals.grandTotal.toFixed(2);
    throw new AppError(status.CONFLICT, `The total is ${total}. Check the cart again`);
  }
  const { order, replayed } = await OrderService.createOrder(
    {
      businessId: branch.businessId,
      branchId: branch.id,
      source: 'POS',
      fulfillmentType: 'IN_STORE',
      status: 'COMPLETED',
      lines,
      totals,
      payment: { method: 'CASH', collected: true },
      idempotencyKey,
      actor: { userId: auth.userId, memberId: member.id },
    },
    async (tx, row) => {
      const context = {
        businessId: row.businessId,
        branchId: row.branchId,
        referenceType: 'Order',
        referenceId: row.id,
        actorMemberId: member.id,
      };
      await InventoryService.deduct(tx, context, lines, 'POS_SALE');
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
      () => emitEvent('order.created', order, order.id, { source: 'POS' }),
    );
  }
  return { order: OrderService.view(order), replayed };
};

const receipt = async (auth: IAuthUser, orderId: string) => {
  const { order } = await OrderService.forStaff(auth, orderId, 'pos.use');
  if (order.source !== 'POS' || !order.createdByMemberId) throw new AppError(status.NOT_FOUND, 'Receipt not found');
  const [business, cashier] = await Promise.all([
    prisma.business.findUniqueOrThrow({ where: { id: order.businessId } }),
    prisma.businessMember.findUnique({
      where: { id: order.createdByMemberId },
      include: { user: { select: { name: true } } },
    }),
  ]);
  const data = OrderService.view(order);
  return {
    business: business.name,
    branch: data.branch,
    cashier: cashier?.user.name,
    orderNumber: data.orderNumber,
    soldAt: data.completedAt,
    items: data.items.map((i) => ({
      name: i.productNameSnapshot,
      variant: i.variantSnapshot,
      sku: i.skuSnapshot,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      discount: i.discount,
      lineTotal: i.lineTotal,
    })),
    subtotal: data.subtotal,
    discountTotal: data.discountTotal,
    grandTotal: data.grandTotal,
    payments: data.payments,
  };
};

export const PosService = { search, byBarcode, validateCart, sell, receipt };
