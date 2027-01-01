'use client';

import Image from 'next/image';
import Link from 'next/link';
import { formatPrice } from '@/libs/site';
import { useCart } from '@/providers/CartContext';
import type { StoreProduct } from '@/types/storefront.type';

export default function ShopProductCard({ product, list }: { product: StoreProduct; list: boolean }) {
  const { addToCart } = useCart();
  const image = product.images[0]?.url;
  const href = `/product/${product.slug}`;
  const inStock = product.variants.filter((item) => item.availableQuantity > 0);
  const only = product.variants.length === 1 ? inStock[0] : undefined;
  const prices = (inStock.length ? inStock : product.variants).map((item) => Number(item.price));
  const lowest = Math.min(...prices);
  const button = `btn btn-outline mt-3 h-10 text-sm ${list ? 'self-start' : ''}`;

  return (
    <li className={list ? 'flex gap-4 border-b border-line pb-6 sm:gap-6' : 'flex flex-col'}>
      <Link href={href} tabIndex={-1} aria-hidden="true" className={`relative block aspect-[3/2] shrink-0 overflow-hidden rounded-2xl bg-well ${list ? 'w-32 self-start sm:w-56' : 'mb-3'}`}>
        {image ? <Image src={image} alt="" fill unoptimized sizes="(max-width: 640px) 50vw, 25vw" className="object-contain p-3" /> : <span className="absolute inset-0 grid place-items-center text-sm text-muted">No image yet</span>}
        {!inStock.length && <span className="absolute left-2 top-2 rounded-full bg-solid px-2.5 py-1 text-xs font-medium text-white">Out of stock</span>}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="text-xs text-muted">{product.category.name}</p>
        <Link href={href} className="mt-1 font-medium hover:underline">{product.name}</Link>
        {list && product.description && <p className="mt-2 line-clamp-2 text-sm text-muted">{product.description}</p>}
        <p className="mb-auto mt-2 text-sm font-semibold">{Math.max(...prices) > lowest && <span className="font-normal text-muted">From </span>}{formatPrice(lowest)}</p>
        {only
          ? <button type="button" onClick={() => addToCart({ productId: product.id, variantId: only.id, slug: product.slug, name: product.name, price: Number(only.price), img: image ?? '', size: only.variantName }, { openCart: true })} className={button}>Add to bag</button>
          : <Link href={href} className={button}>{inStock.length ? 'Choose options' : 'View product'}</Link>}
      </div>
    </li>
  );
}
