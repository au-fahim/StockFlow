"use client";

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, MotionConfig, m } from 'framer-motion';
import { ease } from '@/lib/motion';

export interface AuthShowcaseSlide {
  src: string;
  alt: string;
  eyebrow: string;
  headline: string;
  accent: string;
  caption: string;
}

const DEFAULT_SHOWCASE_SLIDES: readonly AuthShowcaseSlide[] = [
  {
    src: '/images/hero-clean.png',
    alt: 'Editorial lookbook featuring tailored denim and leather outerwear',
    eyebrow: 'The New Season Edit',
    headline: 'Timeless pieces,',
    accent: 'modern edge',
    caption: 'Crafted from natural fibers and designed to be worn for years.',
  },
  {
    src: '/images/who-we-are.jpg',
    alt: 'Daisy atelier craftsmanship and draped silhouettes',
    eyebrow: 'Daisy Atelier',
    headline: 'Quiet luxury,',
    accent: 'every detail',
    caption: 'Small-batch tailoring with effortless drape and enduring form.',
  },
  {
    src: '/banners/banner_6.jpg',
    alt: 'Curated seasonal wardrobe essentials',
    eyebrow: 'Signature Collection',
    headline: 'Dressed for',
    accent: 'every hour',
    caption: 'From morning espresso to evening gallery openings.',
  },
  {
    src: '/banners/banner_8.jpg',
    alt: 'Minimalist neutral tones and structured knitwear',
    eyebrow: 'Curated Wardrobe',
    headline: 'Soft textures,',
    accent: 'lasting form',
    caption: 'Ivory, camel, and cornflower tones built to layer together.',
  },
] as const;

const SLIDE_INTERVAL_MS = 5000;

interface AuthSplitShellProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  footerText: string;
  footerLinkLabel: string;
  footerLinkHref: string;
  slides?: readonly AuthShowcaseSlide[];
  children: ReactNode;
}

export default function AuthSplitShell({
  eyebrow,
  title,
  subtitle,
  footerText,
  footerLinkLabel,
  footerLinkHref,
  slides = DEFAULT_SHOWCASE_SLIDES,
  children,
}: AuthSplitShellProps) {
  const [index, setIndex] = useState(0);

  const isSingle = slides.length <= 1;

  useEffect(() => {
    if (isSingle) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [index, isSingle, slides.length]);

  const current = slides[index % slides.length];

  return (
    <MotionConfig reducedMotion="user">
      <section className="bg-surface px-4 py-5 sm:px-6 sm:py-8 lg:px-8 lg:py-7">
        <div className="mx-auto max-w-6xl overflow-hidden rounded-2xl border border-line bg-white shadow-[0_24px_60px_-32px_rgb(28_26_23/0.22)] sm:rounded-3xl lg:grid lg:min-h-[600px] lg:grid-cols-2">
        {/* Left 1:1 — Single-image gradient animation or infinite-loop editorial showcase */}
        <div className="relative isolate overflow-hidden bg-[#13294a] min-h-[220px] sm:min-h-[280px] lg:min-h-full">
          {isSingle ? (
            <m.div
              animate={{ scale: [1, 1.06, 1] }}
              transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute inset-0 will-change-transform"
            >
              <Image
                src={current.src}
                alt={current.alt}
                fill
                priority
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="object-cover object-center"
              />
            </m.div>
          ) : (
            <AnimatePresence mode="sync" initial={false}>
              <m.div
                key={current.src}
                initial={{ opacity: 0, scale: 1.09 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{
                  opacity: { duration: 1.1, ease: ease.out },
                  scale: { duration: 6.5, ease: 'linear' },
                }}
                className="absolute inset-0 will-change-transform"
              >
                <Image
                  src={current.src}
                  alt={current.alt}
                  fill
                  priority
                  sizes="(min-width: 1024px) 50vw, 100vw"
                  className="object-cover object-center"
                />
              </m.div>
            </AnimatePresence>
          )}

          {/* Animated gradient overlay */}
          <m.div
            aria-hidden="true"
            animate={{
              backgroundPosition: ['0% 50%', '100% 50%', '0% 50%'],
            }}
            transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
            style={{ backgroundSize: '220% 220%' }}
            className="absolute inset-0 bg-gradient-to-tr from-[#0d1c33]/85 via-[#2B5687]/45 to-[#13294a]/75 mix-blend-multiply"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#0d1c33]/85 via-[#0d1c33]/25 to-transparent"
          />

        {/* Top floating badge */}
        <div className="relative z-10 h-full flex flex-col justify-between p-5 sm:p-8 lg:p-10 text-white">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/12 backdrop-blur-md border border-white/20 px-3.5 py-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.18em] text-white/90">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              {current.eyebrow}
            </span>
          </div>

          {/* Bottom animated caption + infinite progress indicators */}
          <div className="max-w-md pt-8 sm:pt-12 lg:pt-0">
            <AnimatePresence mode="wait">
              <m.div
                key={current.headline}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.45, ease: ease.out }}
              >
                <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl leading-[1.08] text-white mb-2">
                  {current.headline}{' '}
                  <em className="italic font-normal text-white/95">{current.accent}</em>
                </h2>
                <p className="text-xs sm:text-sm lg:text-base text-white/80 leading-relaxed">
                  {current.caption}
                </p>
              </m.div>
            </AnimatePresence>

            {!isSingle && (
              <div className="mt-4 sm:mt-6 flex items-center gap-2" aria-label="Lookbook slides">
                {slides.map((slide, i) => {
                  const active = i === index;
                  return (
                    <button
                      key={slide.src}
                      type="button"
                      onClick={() => setIndex(i)}
                      aria-label={`Show slide ${i + 1}: ${slide.eyebrow}`}
                      aria-current={active ? 'true' : undefined}
                      className="group relative h-1 flex-1 max-w-14 rounded-full bg-white/25 overflow-hidden cursor-pointer"
                    >
                      {active && (
                        <m.span
                          key={`bar-${index}`}
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{ duration: SLIDE_INTERVAL_MS / 1000, ease: 'linear' }}
                          style={{ transformOrigin: 'left' }}
                          className="absolute inset-0 bg-white rounded-full"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

          {/* Auth form panel */}
          <div className="flex items-center justify-center bg-white px-6 py-8 sm:px-10 sm:py-10 lg:px-12">
            <div className="w-full max-w-md">
              <Link href="/" className="logo-text mb-7 inline-flex text-[30px] leading-none text-ink" aria-label="Daisy home">
                Daisy
              </Link>

              <AnimatePresence mode="wait" initial={false}>
                <m.div
                  key={`${eyebrow}-${title}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.28, ease: ease.out }}
                >
                  <div className="mb-5 sm:mb-6">
                    <p className="eyebrow mb-2">{eyebrow}</p>
                    <h1 className="font-display mb-2 text-3xl text-ink sm:text-4xl">{title}</h1>
                    <p className="text-sm text-muted">{subtitle}</p>
                  </div>

                  <div>{children}</div>
                </m.div>
              </AnimatePresence>

              <p className="mt-6 text-center text-sm text-muted sm:mt-7">
                {footerText}{' '}
                <Link href={footerLinkHref} className="inline-block py-1 font-semibold text-accent hover:underline">
                  {footerLinkLabel}
                </Link>
              </p>
            </div>
          </div>
        </div>
      </section>
    </MotionConfig>
  );
}
