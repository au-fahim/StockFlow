'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { api } from '@/libs/api';
import { formatPrice } from '@/libs/site';
import type { StoreProduct, StorefrontInfo } from './LiveCatalog';
import { ProductGridLoading } from '@/components/ui/States';

type LandingInfo = StorefrontInfo & { heroSlides?: { id: string; title: string; subtitle: string; imageUrl: string; href: string; ctaLabel: string }[]; promoCards?: { id: string; title: string; subtitle: string; imageUrl: string; href: string; ctaLabel: string }[]; homeSections?: Record<string, string[]> };
const groupTitles: Record<string, string> = { highlighted: 'Featured for you', trending: 'Trending now', newArrivals: 'New arrivals', mostWanted: 'Most wanted', hotSelling: 'Hot selling' };

export default function StorefrontLanding() {
  const [store, setStore] = useState<LandingInfo | null>(null);
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [watched, setWatched] = useState<string[]>([]);
  const [slide, setSlide] = useState(0);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    void api<LandingInfo>('/storefront').then(async (info) => {
      // A product may be sold at only some branches, so collect every branch's products once each.
      const lists = await Promise.all(info.branches.map((branch) => api<StoreProduct[]>(`/storefront/${info.slug}/products?limit=100&branchId=${branch.id}`)));
      const rows = [...new Map(lists.flat().map((product) => [product.id, product])).values()];
      if (active) { setStore(info); setProducts(rows); try { setWatched(JSON.parse(localStorage.getItem('stockflow-last-viewed') ?? '[]') as string[]); } catch { setWatched([]); } }
    }).catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : 'Could not load store content.'); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!store?.heroSlides?.length) return;
    const timer = window.setInterval(() => setSlide((value) => (value + 1) % store.heroSlides!.length), 5500);
    return () => window.clearInterval(timer);
  }, [store]);
  const card = (product: StoreProduct) => <article key={product.id} className="min-w-0"><Link href={`/product/${product.slug}`} className="relative mb-3 block aspect-[3/2] overflow-hidden rounded-2xl bg-well">{product.images[0] ? <Image src={product.images[0].url} alt={product.name} fill unoptimized sizes="(max-width: 640px) 50vw, 25vw" className="object-contain p-3" /> : <span className="absolute inset-0 grid place-items-center text-xs text-muted">Image coming soon</span>}</Link><p className="text-xs text-muted">{product.category.name}</p><Link className="mt-1 block font-medium hover:underline" href={`/product/${product.slug}`}>{product.name}</Link>{product.variants[0] && <p className="mt-2 text-sm font-semibold">{formatPrice(Number(product.variants[0].price))}</p>}</article>;
  const section = (key: string, ids?: string[]) => {
    const selected = ids?.length ? ids.map((id) => products.find((product) => product.id === id)).filter((product): product is StoreProduct => !!product) : [];
    if (!selected.length && key !== 'highlighted') return null;
    const rows = selected.length ? selected : products.slice(0, 8);
    if (!rows.length) return null;
    return <section key={key} className="container mx-auto px-4 py-12 sm:px-6"><div className="mb-6 flex items-end justify-between"><div><p className="eyebrow mb-2">{store?.name}</p><h2 className="font-display text-3xl md:text-4xl">{groupTitles[key] ?? key}</h2></div><Link href="/shop" className="text-sm font-semibold underline">Shop all</Link></div><div className="grid grid-cols-2 gap-4 md:grid-cols-4">{rows.map(card)}</div></section>;
  };
  if (error) return <main className="container mx-auto px-4 py-20 text-center"><h1 className="font-display text-3xl">Store is unavailable</h1><p role="alert" className="mt-3 text-sm text-muted">{error}</p><Link href="/shop" className="btn btn-primary mt-6">Try the shop</Link></main>;
  if (!store) return <main><div aria-hidden="true" className="min-h-[420px] bg-foreground/10 motion-safe:animate-pulse md:min-h-[570px]" /><ProductGridLoading label="Loading storefront…" className="container mx-auto px-4 py-12 sm:px-6" /></main>;
  const banners = store.heroSlides ?? [];
  const active = banners[slide];
  return <div>{active ? <section className="relative min-h-[420px] overflow-hidden bg-solid text-white md:min-h-[570px]">{active.imageUrl && <img src={active.imageUrl} alt="" className="absolute inset-0 size-full object-cover opacity-65" />}<div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/25 to-transparent" /><div className="relative z-10 mx-auto flex min-h-[420px] max-w-7xl flex-col items-start justify-center px-6 py-16 md:min-h-[570px] md:px-10"><p className="eyebrow !text-white/80">{store.name}</p><h1 className="mt-3 max-w-2xl font-display text-4xl text-white md:text-6xl">{active.title}</h1><p className="mt-4 max-w-xl text-sm text-white/85 md:text-lg">{active.subtitle}</p><Link href={active.href} className="btn btn-primary mt-7">{active.ctaLabel}</Link></div>{banners.length > 1 && <div className="absolute bottom-4 right-4 z-20 flex">{banners.map((item, index) => <button key={item.id} type="button" aria-label={`Show banner ${index + 1}`} aria-pressed={slide === index} onClick={() => setSlide(index)} className="grid size-8 place-items-center"><span className={`size-3 rounded-full border border-white ${slide === index ? 'bg-white' : 'bg-transparent'}`} /></button>)}</div>}</section> : <section className="bg-well px-4 py-16 text-center sm:py-24"><p className="eyebrow mb-3">{store.name}</p><h1 className="font-display text-4xl md:text-6xl">Welcome to our store</h1><p className="mx-auto mt-4 max-w-xl text-muted">{store.description || 'Browse products currently available from our store branches.'}</p><Link href="/shop" className="btn btn-primary mt-7">Explore products</Link></section>}
    {(store.promoCards ?? []).length > 0 && <section className="container mx-auto grid gap-4 px-4 py-10 sm:grid-cols-2 sm:px-6">{store.promoCards!.map((item) => <Link key={item.id} href={item.href} className="group relative flex min-h-64 items-end overflow-hidden rounded-3xl bg-well p-6 text-white">{item.imageUrl && <img src={item.imageUrl} alt="" className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105" />}<span className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" /><span className="relative"><strong className="block font-display text-2xl">{item.title}</strong><span className="mt-1 block text-sm">{item.subtitle}</span><span className="mt-3 inline-block text-sm font-semibold underline">{item.ctaLabel}</span></span></Link>)}</section>}
    {(['highlighted', 'trending', 'newArrivals', 'mostWanted', 'hotSelling'] as const).map((key) => section(key, store.homeSections?.[key]))}
    {watched.length > 0 && <section className="container mx-auto px-4 py-12 sm:px-6"><h2 className="mb-6 font-display text-3xl">Recently viewed</h2><div className="grid grid-cols-2 gap-4 md:grid-cols-4">{watched.map((id) => products.find((product) => product.id === id)).filter((product): product is StoreProduct => !!product).map(card)}</div></section>}
    {products.length === 0 && <section className="container mx-auto px-4 py-12 text-center text-muted">No published products are available yet.</section>}
  </div>;
}
