'use client';

import Image from 'next/image';
import Link from 'next/link';
import ErrorState from '@/components/shared/ErrorState';
import { ProductGridLoading } from '@/components/ui/States';
import { useProducts, useRetryShop } from '@/hook/storefront.hook';
import { formatPrice } from '@/libs/site';
import type { StoreProduct } from '@/types/storefront.type';

const SHOWN = 4;
// One more than shown, because the open product can be among them.
const limit = SHOWN + 1;

/** Products of the same category. A small category is filled up with others, so the heading changes too. */
export default function SimilarProducts({ product }: { product: StoreProduct }) {
  const others = (rows: StoreProduct[] = []) => rows.filter((item) => item.id !== product.id);
  const retry = useRetryShop();
  const similar = useProducts({ limit, categoryId: product.category.id });
  const same = others(similar.data?.data);
  const fillUp = similar.isSuccess && !same.length;
  const more = useProducts({ limit }, fillUp);
  const used = fillUp ? more : similar;
  const shown = (fillUp ? others(more.data?.data) : same).slice(0, SHOWN);

  if (used.isPending) return <ProductGridLoading label="Loading similar products…" count={SHOWN} />;
  if (used.isSuccess && !shown.length) return null;

  return (
    <section aria-labelledby="similar-title">
      <h2 id="similar-title" className="font-display text-3xl">{fillUp ? 'You may also like' : 'Similar products'}</h2>
      {used.isError && !shown.length && <ErrorState error={used.error} onRetry={retry} className="mt-4 text-red-700" />}
      <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4">
        {shown.map((item) => {
          const image = item.images[0]?.url;
          const price = item.variants[0]?.price;
          return (
            <Link key={item.id} href={`/product/${item.slug}`} className="group block">
              <span className="relative block aspect-[3/2] overflow-hidden rounded-2xl bg-well">
                {image ? <Image src={image} alt="" fill unoptimized sizes="(max-width: 768px) 50vw, 25vw" className="object-contain p-3" /> : <span className="absolute inset-0 grid place-items-center text-sm text-muted">No image yet</span>}
              </span>
              <span className="mt-3 block text-xs text-muted">{item.category.name}</span>
              <span className="mt-1 block font-medium group-hover:underline">{item.name}</span>
              {price && <span className="mt-1 block text-sm font-semibold">{formatPrice(Number(price))}</span>}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
