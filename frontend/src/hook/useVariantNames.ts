'use client';

import { useEffect, useState } from 'react';
import { apiPage, type Product } from '@/libs/api';

/** Stock endpoints return only variant IDs, so names are looked up from the catalog. */
export function useVariantNames(businessId: string | undefined) {
  const [names, setNames] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    if (!businessId) return;
    let active = true;
    const load = async () => {
      const found = new Map<string, string>();
      let totalPages = 1;
      for (let page = 1; active && page <= totalPages; page += 1) {
        const { data, meta } = await apiPage<Product[]>(`/products/${businessId}?page=${page}&limit=100`);
        for (const product of data) for (const variant of product.variants) found.set(variant.id, `${product.name} · ${variant.variantName}`);
        totalPages = meta?.totalPages ?? 1;
      }
      if (active) setNames(found);
    };
    // Names are a convenience; the short ID is shown when they cannot be loaded.
    load().catch(() => undefined);
    return () => { active = false; };
  }, [businessId]);
  return (variantId: string) => names.get(variantId) ?? `Variant ${variantId.slice(0, 8)}`;
}
