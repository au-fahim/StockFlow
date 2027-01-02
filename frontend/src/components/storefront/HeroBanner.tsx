'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { Storefront } from '@/types/storefront.type';

const SLIDE_MS = 5500;

export default function HeroBanner({ store }: { store: Storefront }) {
  const [slide, setSlide] = useState(0);
  const banners = store.heroSlides;
  const count = banners.length;

  useEffect(() => {
    if (count < 2) return;
    const timer = window.setInterval(() => setSlide((value) => (value + 1) % count), SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [count]);

  if (!count) {
    return (
      <section className="bg-well px-4 py-16 text-center sm:py-24">
        <p className="eyebrow mb-3">{store.name}</p>
        <h1 className="font-display text-4xl md:text-6xl">Welcome to our store</h1>
        <p className="mx-auto mt-4 max-w-xl text-muted">{store.description || 'Browse products currently available from our store branches.'}</p>
        <Link href="/shop" className="btn btn-primary mt-7">Explore products</Link>
      </section>
    );
  }

  const shown = slide % count;
  const banner = banners[shown];
  return (
    <section className="relative min-h-[420px] overflow-hidden bg-solid text-white md:min-h-[570px]">
      {banner.imageUrl && <Image src={banner.imageUrl} alt="" fill unoptimized loading="eager" sizes="100vw" className="object-cover opacity-65" />}
      <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/25 to-transparent" />
      <div className="relative z-10 mx-auto flex min-h-[420px] max-w-7xl flex-col items-start justify-center px-6 py-16 md:min-h-[570px] md:px-10">
        <p className="eyebrow !text-white/80">{store.name}</p>
        <h1 className="mt-3 max-w-2xl font-display text-4xl text-white md:text-6xl">{banner.title}</h1>
        <p className="mt-4 max-w-xl text-sm text-white/85 md:text-lg">{banner.subtitle}</p>
        <Link href={banner.href} className="btn btn-primary mt-7">{banner.ctaLabel}</Link>
      </div>
      {count > 1 && (
        <div className="absolute bottom-4 right-4 z-20 flex">
          {banners.map((item, index) => (
            <button key={item.id} type="button" aria-label={`Show banner ${index + 1}`} aria-pressed={shown === index} onClick={() => setSlide(index)} className="grid size-8 place-items-center">
              <span className={`size-3 rounded-full border border-white ${shown === index ? 'bg-white' : 'bg-transparent'}`} />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
