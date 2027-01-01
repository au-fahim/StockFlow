import { describe, expect, it } from 'vitest';
import { planDelivery } from '../src/app/modules/commerce/deliveryBranch';
import { storefrontListQuerySchema } from '../src/app/modules/storefront/storefront.validation';

const offer = (branchId: string, free: number, price = 100) => ({ branchId, free, price });

describe('delivery branch', () => {
  it('keeps only branches that have every product', () => {
    const { branches, problem } = planDelivery([
      { name: 'Cap', quantity: 1, offers: [offer('a', 5), offer('b', 5)] },
      { name: 'Shoes', quantity: 2, offers: [offer('a', 1), offer('b', 3, 50.5)] },
    ]);
    expect(problem).toBe('');
    expect(branches).toEqual([{ branchId: 'b', missing: [], subtotal: 201, spare: 1 }]);
  });
  it('says what is left when no branch has enough', () => {
    expect(planDelivery([{ name: 'Cap', quantity: 3, offers: [offer('a', 2), offer('b', 1)] }]).problem).toContain('Cap has only 2 left');
    expect(planDelivery([{ name: 'Cap', quantity: 1, offers: [] }]).problem).toContain('Cap is out of stock');
  });
  it('names the product to order separately when branches hold different products', () => {
    const { branches, problem } = planDelivery([
      { name: 'Cap', quantity: 1, offers: [offer('a', 5)] },
      { name: 'Mug', quantity: 1, offers: [offer('a', 5)] },
      { name: 'Shoes', quantity: 1, offers: [offer('b', 5)] },
    ]);
    expect(branches).toEqual([]);
    expect(problem).toContain('remove Shoes and order it separately');
  });
});

describe('shop filters', () => {
  const read = (input: object) => storefrontListQuerySchema.safeParse(input);
  it('reads prices, stock and sorting from the address', () => {
    expect(read({ minPrice: '100', maxPrice: '500.5', inStock: 'true', sort: 'price-desc', categorySlug: 'food' }).data).toMatchObject({ minPrice: 100, maxPrice: 500.5, inStock: true, sort: 'price-desc' });
    expect(read({}).data?.sort).toBe('name');
  });
  it('refuses unknown values', () => {
    for (const input of [{ sort: 'random' }, { minPrice: '-1' }, { inStock: 'yes' }]) expect(read(input).success).toBe(false);
  });
});
