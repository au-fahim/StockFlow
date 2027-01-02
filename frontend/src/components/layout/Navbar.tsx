"use client";

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { ShoppingBag, User, ChevronDown } from 'lucide-react';
import { m, AnimatePresence, useAnimationControls } from 'framer-motion';
import { useCart } from '@/providers/CartContext';
import CartSidebar from '@/components/cart/CartSidebar';
import MobileMenu from '@/components/layout/MobileMenu';
import SearchForm from '@/components/layout/SearchForm';
import ErrorState from '@/components/shared/ErrorState';
import { isCurrentPage, mainNav } from '@/libs/site';
import { useStorefrontBranding } from '@/hook/useStorefrontBranding';
import { useCategories, useRetryShop } from '@/hook/storefront.hook';
import { loginPath } from '@/libs/nextPath';
import { useCustomerLogout, useSession } from '@/hook/auth.hook';
import ThemeToggle from '@/components/ui/ThemeToggle';
import ReturnWindow from '@/components/storefront/ReturnWindow';
import StoreLogo from '@/components/ui/StoreLogo';
import { brandOf } from '@/libs/branding';

const iconButton =
  'relative inline-flex items-center justify-center w-11 h-11 rounded-full text-ink hover:bg-well transition-colors';

export default function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isShopMenuOpen, setIsShopMenuOpen] = useState(false);
  const categories = useCategories();
  const retry = useRetryShop();
  const { status, me } = useSession();
  const logout = useCustomerLogout();
  const signedIn = status === 'in';
  // Customers log out from their account page.
  const isTeam = Boolean(me?.memberships.length);
  const router = useRouter();
  const { cartCount, toggleCart } = useCart();
  const pathname = usePathname();
  const brand = brandOf(useStorefrontBranding());
  const badgeControls = useAnimationControls();
  const shopToggleRef = useRef<HTMLButtonElement>(null);

  // Replay a small spring "bump" on the badge whenever the cart count changes.
  useEffect(() => {
    if (cartCount > 0) {
      badgeControls.start({ scale: [1.4, 1], opacity: 1, transition: { type: 'spring', stiffness: 500, damping: 15 } });
    }
  }, [cartCount, badgeControls]);

  const isActive = (href: string) => isCurrentPage(pathname, href);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 8);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close the menu after navigating (state adjusted during render, not in an effect).
  const [lastPathname, setLastPathname] = useState(pathname);
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    setIsShopMenuOpen(false);
  }

  const logIn = (event: React.MouseEvent) => {
    event.preventDefault();
    router.push(loginPath());
  };

  const linkClass = (href: string) =>
    `relative py-2 text-[15px] transition-colors hover:text-ink ${
      isActive(href)
        ? 'text-ink font-semibold after:absolute after:left-0 after:right-0 after:-bottom-0.5 after:h-px after:bg-ink'
        : 'text-muted'
    }`;

  const categoriesProblem = categories.isError && !categories.data && (
    <ErrorState error={categories.error} onRetry={retry} />
  );

  const cartBadge = (
    <AnimatePresence>
      {cartCount > 0 && (
        <m.span
          key="badge"
          initial={{ scale: 0.6, opacity: 0 }}
          animate={badgeControls}
          exit={{ scale: 0.6, opacity: 0, transition: { duration: 0.15 } }}
          aria-hidden="true"
          className="absolute top-1 right-0.5 bg-accent text-primary-foreground text-[11px] font-semibold min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full ring-2 ring-surface tabular-nums"
        >
          {cartCount}
        </m.span>
      )}
    </AnimatePresence>
  );

  return (
    <>
      <div className="bg-solid text-white/90 text-xs tracking-wide py-2.5 text-center px-4">
        Pick up in store or get it delivered ·{' '}
        <Link href="/returns" className="underline underline-offset-2 hover:text-white">
          <ReturnWindow />
        </Link>
      </div>
      <header
        className={`sticky top-0 z-50 transition-[background-color,box-shadow,border-color] duration-300 border-b ${
          isScrolled
            ? 'bg-surface/85 backdrop-blur-xl border-line shadow-[0_1px_20px_-12px_rgb(0_0_0/0.25)]'
            : 'bg-surface border-transparent'
        }`}
      >
        <div className="container mx-auto px-4 sm:px-6 h-[72px] flex items-center justify-between gap-3 sm:gap-6">
          <Link href="/" className="flex min-w-0 items-center gap-2.5" aria-label={`${brand.name} home`}>
            <StoreLogo url={brand.logoUrl} size={34} fallback={<Image src="/logo.png" alt="" width={34} height={34} className="object-contain" />} />
            <span className="logo-text line-clamp-1 pr-1.5 break-all text-[26px] leading-tight text-ink sm:text-[34px] xl:max-w-72">{brand.name}</span>
          </Link>

          <nav className="hidden shrink-0 lg:flex items-center gap-5 xl:gap-8" aria-label="Main">
            {mainNav.map((item) =>
              item.href === '/shop' ? (
                <div
                  key={item.href}
                  className="relative"
                  onMouseEnter={() => setIsShopMenuOpen(true)}
                  onMouseLeave={() => setIsShopMenuOpen(false)}
                  // Keyboard: Esc closes and returns focus to the toggle; tabbing out closes the menu.
                  onKeyDown={(e) => {
                    if (e.key === 'Escape' && isShopMenuOpen) {
                      setIsShopMenuOpen(false);
                      shopToggleRef.current?.focus();
                    }
                  }}
                  onBlur={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsShopMenuOpen(false);
                  }}
                >
                  <div className="flex items-center gap-0.5">
                    <Link href="/shop" className={linkClass('/shop')} aria-current={isActive('/shop') ? 'page' : undefined}>
                      Shop
                    </Link>
                    <button
                      ref={shopToggleRef}
                      type="button"
                      onClick={() => setIsShopMenuOpen((o) => !o)}
                      aria-expanded={isShopMenuOpen}
                      aria-label="Show shop categories"
                      className="p-1.5 text-muted hover:text-ink"
                    >
                      <ChevronDown
                        size={14}
                        className={`transition-transform duration-200 ${isShopMenuOpen ? 'rotate-180' : ''}`}
                      />
                    </button>
                  </div>
                  <AnimatePresence>
                    {isShopMenuOpen && (
                      <m.div
                        initial={{ opacity: 0, y: 8, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 4, scale: 0.98, transition: { duration: 0.12 } }}
                        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                        style={{ transformOrigin: 'top center' }}
                        className="absolute left-1/2 -translate-x-1/2 top-full pt-3 z-50"
                      >
                        <div className="bg-card rounded-2xl shadow-[0_24px_60px_-20px_rgb(0_0_0/0.25)] ring-1 ring-line p-6 grid grid-cols-[1fr_1fr_auto] gap-x-8 w-[480px]">
                          <div className="col-span-2">
                            <p className="eyebrow mb-3">Categories</p>
                            <div className="grid grid-cols-2 gap-x-8 gap-y-1">
                              {categories.data?.map((c) => (
                                <Link
                                  key={c.slug}
                                  href={`/shop?category=${c.slug}`}
                                  className="py-1.5 text-sm text-ink/80 hover:text-ink hover:translate-x-0.5 transition-[color,translate]"
                                >
                                  {c.name}
                                </Link>
                              ))}
                            </div>
                            {categoriesProblem}
                          </div>
                          <div className="border-l border-line pl-8">
                            <p className="eyebrow mb-3">Browse</p>
                            <div className="flex flex-col gap-1">
                              <Link href="/shop" className="py-1.5 text-sm font-semibold text-accent hover:underline whitespace-nowrap">
                                Shop all &rarr;
                              </Link>
                            </div>
                          </div>
                        </div>
                      </m.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`${linkClass(item.href)} whitespace-nowrap`}
                  aria-current={isActive(item.href) ? 'page' : undefined}
                >
                  {item.label}
                </Link>
              ),
            )}
          </nav>

          <div className="flex shrink-0 items-center gap-1">
            <SearchForm className="hidden lg:block w-32 xl:w-60 mr-1 xl:mr-2" />
            <ThemeToggle className="hidden! text-ink lg:inline-flex!" />
            {signedIn ? (
              <>
                <Link href="/dashboard/user" className={`${iconButton} hidden! sm:inline-flex!`} aria-label="My account" title="My account">
                  <User size={21} strokeWidth={1.6} />
                </Link>
                {isTeam && <button type="button" disabled={logout.isPending} onClick={() => logout.mutate()} className="hidden h-11 items-center whitespace-nowrap rounded-full px-3 text-[15px] text-ink transition-colors hover:bg-well disabled:opacity-50 sm:inline-flex">Log out</button>}
              </>
            ) : status !== 'loading' && (
              <Link href="/login" onClick={logIn} className="mr-1 hidden h-10 items-center whitespace-nowrap rounded-full bg-ink px-5 text-[15px] font-medium text-surface transition-opacity hover:opacity-90 sm:inline-flex">Log in</Link>
            )}
            <button type="button" onClick={toggleCart} className={iconButton} aria-label={`Open cart, ${cartCount} items`}>
              <ShoppingBag size={21} strokeWidth={1.6} />
              {cartBadge}
            </button>
            <MobileMenu className={`${iconButton} lg:hidden!`} />
          </div>
        </div>
      </header>
      <CartSidebar />
    </>
  );
}
