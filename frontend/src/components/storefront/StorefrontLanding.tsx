'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import ErrorState from '@/components/shared/ErrorState';
import { ProductGridLoading } from '@/components/ui/States';
import { useHomeProducts, useRetryShop, useStorefront } from '@/hook/storefront.hook';
import { errorMessage } from '@/libs/api';
import { getLastViewed } from '@/libs/last-viewed';
import { formatPrice } from '@/libs/site';
import type { HomeSectionName, StoreBanner, StoreProduct } from '@/types/storefront.type';
import HeroBanner from './HeroBanner';
import StoreName from './StoreName';

const FALLBACK_SIZE = 8;
const RECENTLY_VIEWED_SIZE = 8;
const wrapper = 'container mx-auto px-4 py-12 sm:px-6';
const grid = 'grid grid-cols-2 gap-4 md:grid-cols-4';
const sections: { name: HomeSectionName; title: string }[] = [
  { name: 'highlighted', title: 'Featured for you' },
  { name: 'trending', title: 'Trending now' },
  { name: 'newArrivals', title: 'New arrivals' },
  { name: 'mostWanted', title: 'Most wanted' },
  { name: 'hotSelling', title: 'Hot selling' },
];

/** Keeps the order of the IDs and leaves out products that are no longer sold. */
const pick = (ids: string[], products: StoreProduct[]) =>
  ids.map((id) => products.find((product) => product.id === id)).filter((product) => product !== undefined);

function ProductTile({ product }: { product: StoreProduct }) {
  const href = `/product/${product.slug}`;
  const image = product.images[0]?.url;
  const price = product.variants[0]?.price;
  return (
    <article className="min-w-0">
      <Link href={href} className="relative mb-3 block aspect-[3/2] overflow-hidden rounded-2xl bg-well">
        {image ? <Image src={image} alt={product.name} fill unoptimized sizes="(max-width: 640px) 50vw, 25vw" className="object-contain p-3" /> : <span className="absolute inset-0 grid place-items-center text-xs text-muted">Image coming soon</span>}
      </Link>
      <p className="text-xs text-muted">{product.category.name}</p>
      <Link className="mt-1 block font-medium hover:underline" href={href}>{product.name}</Link>
      {price && <p className="mt-2 text-sm font-semibold">{formatPrice(Number(price))}</p>}
    </article>
  );
}

function ProductGroup({ title, products }: { title: string; products: StoreProduct[] }) {
  return (
    <section className={wrapper}>
      <div className="mb-6 flex items-end justify-between">
        <div><p className="eyebrow mb-2"><StoreName /></p><h2 className="font-display text-3xl md:text-4xl">{title}</h2></div>
        <Link href="/shop" className="text-sm font-semibold underline">Shop all</Link>
      </div>
      <div className={grid}>{products.map((product) => <ProductTile key={product.id} product={product} />)}</div>
    </section>
  );
}

function RecentlyViewed({ products }: { products: StoreProduct[] }) {
  const [ids] = useState(getLastViewed);
  const viewed = pick(ids, products).slice(0, RECENTLY_VIEWED_SIZE);
  if (!viewed.length) return null;
  return (
    <section className={wrapper}>
      <h2 className="mb-6 font-display text-3xl">Recently viewed</h2>
      <div className={grid}>{viewed.map((product) => <ProductTile key={product.id} product={product} />)}</div>
    </section>
  );
}

function PromoCards({ cards }: { cards: StoreBanner[] }) {
  if (!cards.length) return null;
  return (
    <section className="container mx-auto grid gap-4 px-4 py-10 sm:grid-cols-2 sm:px-6">
      {cards.map((card) => (
        <Link key={card.id} href={card.href} className="group relative flex min-h-64 items-end overflow-hidden rounded-3xl bg-well p-6 text-white">
          {card.imageUrl && <Image src={card.imageUrl} alt="" fill unoptimized sizes="(max-width: 640px) 100vw, 50vw" className="object-cover transition-transform duration-500 group-hover:scale-105" />}
          <span className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
          <span className="relative">
            <strong className="block font-display text-2xl">{card.title}</strong>
            <span className="mt-1 block text-sm">{card.subtitle}</span>
            <span className="mt-3 inline-block text-sm font-semibold underline">{card.ctaLabel}</span>
          </span>
        </Link>
      ))}
    </section>
  );
}

export default function StorefrontLanding() {
  const store = useStorefront();
  const products = useHomeProducts();
  const retry = useRetryShop();
  const loading = <ProductGridLoading label="Loading products…" className={wrapper} />;

  if (!store.data) {
    if (store.isPending) return <div><div aria-hidden="true" className="min-h-[420px] bg-foreground/10 motion-safe:animate-pulse md:min-h-[570px]" />{loading}</div>;
    return (
      <div className="container mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-3xl">Store is unavailable</h1>
        <p role="alert" className="mt-3 text-sm text-muted">{errorMessage(store.error)}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={retry} className="btn btn-primary">Try again</button>
          <Link href="/shop" className="btn btn-outline">Try the shop</Link>
        </div>
      </div>
    );
  }

  const rows = products.data;
  const { heroSlides, promoCards, homeSections } = store.data;
  const groups = sections.map(({ name, title }) => {
    const selected = pick(homeSections[name] ?? [], rows ?? []);
    return { title, products: name === 'highlighted' && !selected.length ? (rows ?? []).slice(0, FALLBACK_SIZE) : selected };
  });

  return (
    <div>
      <HeroBanner key={heroSlides.length} store={store.data} />
      <PromoCards cards={promoCards} />
      {products.isPending && loading}
      {products.isError && !rows && <ErrorState error={products.error} onRetry={retry} className={`${wrapper} justify-center text-red-700`} />}
      {groups.map((group) => group.products.length > 0 && <ProductGroup key={group.title} {...group} />)}
      {rows && <RecentlyViewed products={rows} />}
      {rows?.length === 0 && <section className="container mx-auto px-4 py-12 text-center text-muted">No published products are available yet.</section>}
    </div>
  );
}
