'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRemote } from '@/hook/useRemote';
import { formatPrice } from '@/libs/site';
import type { StoreProduct } from './LiveCatalog';

const SHOWN = 4;

/** Products of the same category. A small category is filled up with others, so the heading changes too. */
export default function SimilarProducts({ storeSlug, product }: { storeSlug: string; product: StoreProduct }) {
  const others = (rows: StoreProduct[] | null) => (rows ?? []).filter((item) => item.id !== product.id);
  const similar = useRemote<StoreProduct[]>(`/storefront/${storeSlug}/products?limit=${SHOWN + 1}&categoryId=${product.category.id}`);
  const same = others(similar.data);
  const more = useRemote<StoreProduct[]>(similar.data && !same.length ? `/storefront/${storeSlug}/products?limit=${SHOWN + 1}` : null);
  const shown = (same.length ? same : others(more.data)).slice(0, SHOWN);
  if (!shown.length) return null;

  return (
    <section aria-labelledby="similar-title">
      <h2 id="similar-title" className="font-display text-3xl">{same.length ? 'Similar products' : 'You may also like'}</h2>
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
