import { describe, expect, it } from 'vitest';
import { checkoutSchema } from '../src/app/modules/commerce/commerce.validation';

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const pickup = { fulfillmentType: 'PICKUP', paymentMethod: 'PAY_AT_PICKUP' };
const accepts = (input: unknown) => checkoutSchema.safeParse(input).success;

describe('checkout items', () => {
  it('still accepts a checkout of the saved cart', () => {
    expect(accepts(pickup)).toBe(true);
  });
  it('accepts items for a chosen branch', () => {
    expect(accepts({ ...pickup, branchId: id(1), items: [{ variantId: id(2), quantity: 2 }] })).toBe(true);
  });
  it('accepts delivery items without a branch, because the server chooses it', () => {
    expect(accepts({ fulfillmentType: 'DELIVERY', paymentMethod: 'COD', addressId: id(3), items: [{ variantId: id(2), quantity: 1 }] })).toBe(true);
  });
  it('refuses items without a branch, repeated products, empty lists and bad quantities', () => {
    const line = { variantId: id(2), quantity: 1 };
    expect(accepts({ ...pickup, items: [line] })).toBe(false);
    expect(accepts({ ...pickup, branchId: id(1), items: [line, line] })).toBe(false);
    expect(accepts({ ...pickup, branchId: id(1), items: [] })).toBe(false);
    expect(accepts({ ...pickup, branchId: id(1), items: [{ ...line, quantity: 0 }] })).toBe(false);
    expect(accepts({ ...pickup, branchId: id(1), items: [{ ...line, unitPrice: 1 }] })).toBe(false);
  });
});
