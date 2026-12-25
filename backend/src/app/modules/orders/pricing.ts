import status from 'http-status';
import { type Offer, Prisma } from '../../../generated/prisma/client';
import { prisma } from '../../lib/prisma';
import AppError from '../../utils/appError';

const { Decimal } = Prisma;
type Decimal = Prisma.Decimal;
const ZERO = new Decimal(0);

export interface ISellable {
  variantId: string;
  productId: string;
  productName: string;
  sku: string;
  variantName: string;
  attributes: Prisma.JsonValue;
  barcode: string | null;
  unitPrice: Decimal;
  unitDiscount: Decimal;
  offerId: string | null;
  available: number;
}
export type IPricedLine = ISellable & { quantity: number; discount: Decimal };

const discountOf = (offer: Offer, price: Decimal) =>
  Decimal.min(
    price,
    offer.discountType === 'FIXED'
      ? offer.discountValue
      : price.mul(offer.discountValue).div(100).toDecimalPlaces(2),
  );

/**
 * Products a branch can sell now, with their server-side price and stock. A product is sold at
 * every branch unless its branch listing is switched off. The best single offer applies.
 */
export async function findSellable(
  businessId: string,
  branchId: string,
  where: Prisma.ProductVariantWhereInput,
  take?: number,
): Promise<ISellable[]> {
  const now = new Date();
  const [variants, offers] = await Promise.all([
    prisma.productVariant.findMany({
      where: {
        AND: [where],
        businessId,
        status: 'ACTIVE',
        deletedAt: null,
        product: {
          status: 'PUBLISHED',
          deletedAt: null,
          branchProducts: {
            none: { branchId, OR: [{ isAvailable: false }, { status: 'INACTIVE' }] },
          },
        },
      },
      include: {
        product: { include: { branchProducts: { where: { branchId } } } },
        inventoryBalances: { where: { branchId } },
      },
      orderBy: [{ product: { name: 'asc' } }, { variantName: 'asc' }, { id: 'asc' }],
      ...(take ? { take } : {}),
    }),
    prisma.offer.findMany({
      where: {
        businessId,
        status: 'ACTIVE',
        startsAt: { lte: now },
        endsAt: { gt: now },
        OR: [{ branchId: null }, { branchId }],
      },
    }),
  ]);
  return variants.map((v) => {
    const unitPrice = v.product.branchProducts[0]?.priceOverride ?? v.basePrice;
    let unitDiscount = ZERO;
    let offerId: string | null = null;
    for (const offer of offers) {
      if (offer.productId && offer.productId !== v.productId) continue;
      if (offer.categoryId && offer.categoryId !== v.product.categoryId) continue;
      const discount = discountOf(offer, unitPrice);
      if (discount.gt(unitDiscount)) {
        unitDiscount = discount;
        offerId = offer.id;
      }
    }
    const stock = v.inventoryBalances[0];
    return {
      variantId: v.id,
      productId: v.productId,
      productName: v.product.name,
      sku: v.product.sku,
      variantName: v.variantName,
      attributes: v.attributes,
      barcode: v.barcode,
      unitPrice,
      unitDiscount,
      offerId,
      available: stock ? stock.quantityOnHand - stock.quantityReserved - stock.quantityDamaged : 0,
    };
  });
}

/** Prices a list of items. Repeated variants are merged into one line. */
export async function priceLines(
  businessId: string,
  branchId: string,
  items: { variantId: string; quantity: number }[],
): Promise<IPricedLine[]> {
  const quantities = new Map<string, number>();
  for (const i of items) {
    quantities.set(i.variantId, (quantities.get(i.variantId) ?? 0) + i.quantity);
  }
  const found = await findSellable(businessId, branchId, { id: { in: [...quantities.keys()] } });
  if (found.length !== quantities.size) {
    throw new AppError(status.CONFLICT, 'One or more products are not sold at this branch');
  }
  return found.map((line) => {
    const quantity = quantities.get(line.variantId) ?? 0;
    return { ...line, quantity, discount: line.unitDiscount.mul(quantity) };
  });
}

export const inStock = (lines: IPricedLine[]) => lines.every((l) => l.available >= l.quantity);

export interface ITotals {
  subtotal: Decimal;
  discountTotal: Decimal;
  deliveryCharge: Decimal;
  grandTotal: Decimal;
}

export function totalsOf(
  lines: IPricedLine[],
  { extraDiscount = ZERO, deliveryCharge = ZERO }: Partial<Record<string, Decimal>> = {},
): ITotals {
  const subtotal = lines.reduce((sum, l) => sum.add(l.unitPrice.mul(l.quantity)), ZERO);
  const discountTotal = lines.reduce((sum, l) => sum.add(l.discount), extraDiscount);
  return {
    subtotal,
    discountTotal,
    deliveryCharge,
    grandTotal: subtotal.sub(discountTotal).add(deliveryCharge),
  };
}

export const linesView = (lines: IPricedLine[]) =>
  lines.map((l) => ({
    variantId: l.variantId,
    productName: l.productName,
    variantName: l.variantName,
    sku: l.sku,
    unitPrice: l.unitPrice.toFixed(2),
    quantity: l.quantity,
    discount: l.discount.toFixed(2),
    lineTotal: l.unitPrice.mul(l.quantity).sub(l.discount).toFixed(2),
    available: l.available,
    inStock: l.available >= l.quantity,
  }));

export const totalsView = (t: ITotals) => ({
  subtotal: t.subtotal.toFixed(2),
  discountTotal: t.discountTotal.toFixed(2),
  deliveryCharge: t.deliveryCharge.toFixed(2),
  grandTotal: t.grandTotal.toFixed(2),
});

/** Money and percentages kept in the business settings JSON. Bad values use the default. */
export function numberSetting(settings: unknown, name: string, fallback: number) {
  const value = (settings as Record<string, unknown> | null)?.[name];
  return typeof value === 'number' && value >= 0 ? value : fallback;
}
