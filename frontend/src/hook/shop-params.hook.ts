'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { isPrice } from '@/schemas/storefront.schema';
import type { ProductSort } from '@/types/storefront.type';

const DEFAULT_SORT: ProductSort = 'newest';

export const productSorts: readonly (readonly [ProductSort, string])[] = [
  ['newest', 'Newest first'],
  ['price', 'Price: low to high'],
  ['price-desc', 'Price: high to low'],
  ['name', 'Name: A to Z'],
  ['name-desc', 'Name: Z to A'],
];

const price = (value: string | null) => (value && isPrice(value) ? value : '');

/** The shop's choices live in the address, so a search can be shared and the Back button works. */
export function useShopParams() {
  const router = useRouter();
  const params = useSearchParams();
  const sort = productSorts.find(([value]) => value === params.get('sort'))?.[0] ?? DEFAULT_SORT;
  const href = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    next.delete('page');
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    return next.size ? `/shop?${next}` : '/shop';
  };
  const change = (changes: Record<string, string>) => router.push(href(changes), { scroll: false });
  return {
    q: params.get('q')?.trim().slice(0, 100) ?? '',
    category: params.get('category') ?? '',
    min: price(params.get('min')),
    max: price(params.get('max')),
    stock: params.get('stock') === '1',
    page: Math.max(1, Math.trunc(Number(params.get('page'))) || 1),
    view: params.get('view') === 'list' ? ('list' as const) : ('grid' as const),
    sort,
    href,
    change,
    changeSort: (value: string) => change({ sort: value === DEFAULT_SORT ? '' : value }),
  };
}

export type ShopParams = ReturnType<typeof useShopParams>;
