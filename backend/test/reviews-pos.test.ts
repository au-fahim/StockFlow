import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/app/lib/prisma', () => ({ prisma: {} }));
vi.mock('../src/app/config', () => ({ default: {} }));

import { createPosOrderSchema } from '../src/app/modules/orders/order.validation';
import { reviewSchema, shortName } from '../src/app/modules/reviews/review.service';

const id = '6f1f7a52-9a0a-4a3e-8f0e-0d4f5a2f9b11';
const sale = (extra: object) => createPosOrderSchema.safeParse({ branchId: id, idempotencyKey: 'sale-12345', items: [{ variantId: id, quantity: 1 }], ...extra });

describe('POS customer details', () => {
  it.each(['01712345678', '+8801712345678', '017 1234-5678', '+14155550123'])('accepts %s', (customerPhone) => {
    expect(sale({ customerName: 'Rahim Uddin', customerPhone }).success).toBe(true);
  });
  it.each(['12345', '01212345678', '0171234567', 'not a number'])('refuses %s', (customerPhone) => {
    expect(sale({ customerPhone }).success).toBe(false);
  });
  it('stores the number without spaces', () => expect(sale({ customerPhone: '017 1234-5678' }).data?.customerPhone).toBe('01712345678'));
  it('still accepts a sale without them', () => expect(sale({}).success).toBe(true));
});

describe('product reviews', () => {
  it('hides the full name', () => {
    expect(shortName('Rahim Uddin Khan')).toBe('Rahim K.');
    expect(shortName('Rahim')).toBe('Rahim');
  });
  it('accepts only 1 to 5 whole stars', () => {
    expect(reviewSchema.safeParse({ rating: 5 }).success).toBe(true);
    for (const rating of [0, 6, 4.5]) expect(reviewSchema.safeParse({ rating }).success).toBe(false);
  });
});
