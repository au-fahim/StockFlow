'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LogOut, Menu, User, X } from 'lucide-react';
import SearchForm from '@/components/layout/SearchForm';
import ErrorState from '@/components/shared/ErrorState';
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import ThemeToggle from '@/components/ui/ThemeToggle';
import { useCustomerLogout, useSession } from '@/hook/auth.hook';
import { useCategories, useRetryShop } from '@/hook/storefront.hook';
import { loginPath } from '@/libs/nextPath';
import { isCurrentPage, mainNav } from '@/libs/site';

/** The shop menu on phones and tablets. It slides in from the right and leaves a strip of the page to click on. */
export default function MobileMenu({ className }: { className: string }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const categories = useCategories();
  const retry = useRetryShop();
  const { status, me } = useSession();
  const logout = useCustomerLogout();
  const close = () => setOpen(false);

  // The Back button of the browser also leaves the page below the menu.
  const [lastPathname, setLastPathname] = useState(pathname);
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    setOpen(false);
  }

  const logIn = (event: React.MouseEvent) => {
    event.preventDefault();
    close();
    router.push(loginPath());
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger aria-label="Open menu" className={className}><Menu size={22} aria-hidden="true" /></SheetTrigger>
      <SheetContent
        side="right"
        showCloseButton={false}
        overlayClassName="z-[60] bg-black/45 backdrop-blur-[2px]"
        className="z-[60] h-dvh w-[calc(100%-3.5rem)]! gap-0 border-0 bg-surface p-0 text-base text-ink shadow-[-24px_0_60px_-20px_rgb(0_0_0/0.3)] data-[side=right]:sm:max-w-[400px]!"
      >
        <div className="flex h-[72px] shrink-0 items-center justify-between border-b border-line px-5">
          <SheetTitle className="font-display text-2xl">Menu</SheetTitle>
          <SheetClose aria-label="Close menu" className="-mr-2 flex size-11 items-center justify-center rounded-full text-muted transition-colors hover:bg-well hover:text-ink"><X size={20} aria-hidden="true" /></SheetClose>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
          <SearchForm className="mb-3" onSearch={close} />
          <nav aria-label="Mobile" className="flex flex-col">
            {mainNav.map(({ href, label }) => {
              const current = isCurrentPage(pathname, href);
              return <Link key={href} href={href} onClick={close} aria-current={current ? 'page' : undefined} className={`py-3 font-display text-lg ${current ? 'text-ink' : 'text-ink/70'}`}>{label}</Link>;
            })}
          </nav>
          <p className="eyebrow mt-4 mb-2">Categories</p>
          <div className="flex flex-wrap gap-2">
            {categories.data?.map(({ slug, name }) => <Link key={slug} href={`/shop?category=${slug}`} onClick={close} className="rounded-full bg-well px-4 py-2 text-sm transition-colors hover:bg-ink hover:text-surface">{name}</Link>)}
          </div>
          {categories.isError && !categories.data && <ErrorState error={categories.error} onRetry={retry} />}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-line px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {status === 'in' ? (
            <div className="flex flex-wrap items-center gap-x-6">
              <Link href="/dashboard/user" onClick={close} className="flex min-h-11 items-center gap-2 text-sm"><User size={18} aria-hidden="true" /> My account</Link>
              {/* Customers log out from their account page. */}
              {Boolean(me?.memberships.length) && <button type="button" disabled={logout.isPending} onClick={() => logout.mutate(undefined, { onSettled: close })} className="flex min-h-11 items-center gap-2 text-sm disabled:opacity-50"><LogOut size={18} aria-hidden="true" /> Log out</button>}
            </div>
          ) : <Link href="/login" onClick={logIn} className="btn btn-primary">Log in</Link>}
          <ThemeToggle className="text-ink" />
        </div>
      </SheetContent>
    </Sheet>
  );
}
