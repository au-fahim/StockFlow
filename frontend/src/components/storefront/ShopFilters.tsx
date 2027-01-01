'use client';

import { useId } from 'react';
import PriceFilterForm from '@/components/forms/PriceFilterForm';
import ErrorState from '@/components/shared/ErrorState';
import type { ShopParams } from '@/hook/shop-params.hook';
import { useCategories, useRetryShop } from '@/hook/storefront.hook';

export default function ShopFilters({ shop }: { shop: ShopParams }) {
  // The filters are on the page twice, beside the products and in the panel for phones.
  const group = useId();
  const categories = useCategories();
  const retry = useRetryShop();

  return (
    <div className="space-y-8">
      <fieldset>
        <legend className="mb-2 font-semibold">Category</legend>
        {[{ id: 'all', name: 'All categories', slug: '' }, ...(categories.data ?? [])].map((item) => (
          <label key={item.id} className="flex min-h-10 cursor-pointer items-center gap-3 text-sm has-checked:font-semibold">
            <input type="radio" name={group} checked={shop.category === item.slug} onChange={() => shop.change({ category: item.slug })} />
            {item.name}
          </label>
        ))}
        {categories.isError && !categories.data && <ErrorState error={categories.error} onRetry={retry} className="mt-2 text-red-700" />}
      </fieldset>
      <fieldset>
        <legend className="mb-2 font-semibold">Availability</legend>
        <label className="flex min-h-10 cursor-pointer items-center gap-3 text-sm">
          <input type="checkbox" checked={shop.stock} onChange={(event) => shop.change({ stock: event.target.checked ? '1' : '' })} />
          In stock only
        </label>
      </fieldset>
      <PriceFilterForm key={`${shop.min}-${shop.max}`} applied={{ min: shop.min, max: shop.max }} onApply={shop.change} />
    </div>
  );
}
