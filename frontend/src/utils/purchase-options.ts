import type { Product } from '@/types/product.type';

/** What can be ordered from a supplier: the active variants of published products. */
export const purchaseOptions = (products: Product[] = []) =>
  products
    .filter(({ status }) => status === 'PUBLISHED')
    .flatMap(({ name, sku, variants }) =>
      variants.filter(({ status }) => status === 'ACTIVE').map(({ id, variantName, costPrice }) => ({ value: id, label: `${name} · ${variantName} · ${sku}`, costPrice })),
    );
