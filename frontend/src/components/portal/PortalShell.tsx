'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Fragment, useState } from 'react';
import { ArrowLeftRight, BarChart3, Bell, Boxes, Building2, ClipboardList, LayoutDashboard, LogOut, MapPin, Menu, RotateCcw, ScrollText, Settings, ShieldCheck, ShoppingCart, Sparkles, Store, Tags, Truck, UsersRound } from 'lucide-react';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import ThemeToggle from '@/components/ui/ThemeToggle';
import { useUnreadCount } from '@/hook/notification.hook';
import SearchSelect from '@/components/ui/SearchSelect';
import StoreLogo from '@/components/ui/StoreLogo';
import { useStorefrontBranding } from '@/hook/useStorefrontBranding';
import { businessBrand } from '@/libs/branding';
import { Loading } from '@/components/ui/States';

function PortalNavigation({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { membership } = usePortalAccess();
  const items = [
    { href: '/portal', label: 'Overview', icon: LayoutDashboard },
    ...(membership ? [{ href: '/portal/inventory', label: 'Inventory', icon: Boxes }] : []),
    ...(membership ? [
      { href: '/portal/orders', label: 'Orders', icon: ClipboardList },
      { href: '/portal/pos', label: 'Point of sale', icon: ShoppingCart },
      { href: '/portal/transfers', label: 'Stock transfers', icon: ArrowLeftRight },
      { href: '/portal/procurement', label: 'Procurement', icon: Truck },
      { href: '/portal/returns', label: 'Returns', icon: RotateCcw },
      { href: '/portal/drafts', label: 'AI product drafts', icon: Sparkles },
    ] : []),
    ...(membership?.role === 'ADMIN' || membership?.role === 'MANAGER'
      ? [{ href: '/portal/reports', label: 'Reports', icon: BarChart3 }, { href: '/portal/storefront', label: 'Online storefront', icon: Store }, { href: '/portal/delivery', label: 'Delivery policies', icon: MapPin }, { href: '/portal/team', label: 'Branch team', icon: UsersRound }, { href: '/portal/audit', label: 'Audit log', icon: ScrollText }]
      : []),
    ...(membership?.role === 'ADMIN'
      ? [
          { href: '/portal/admin/branches', label: 'Branches', icon: Building2 },
          { href: '/portal/admin/team', label: 'Team accounts', icon: UsersRound },
          { href: '/portal/admin/admins', label: 'Admins', icon: ShieldCheck },
          { href: '/portal/admin/catalog', label: 'Catalog', icon: Tags },
          { href: '/portal/admin/settings', label: 'Business settings', icon: Settings },
        ]
      : []),
  ];

  return (
    <nav aria-label="Portal navigation" className="space-y-1">
      <p className="px-3 pb-2 pt-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--portal-muted)]">Workspace</p>
      {items.map(({ href, label, icon: Icon }) => {
        const active = href === '/portal' ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${active ? 'bg-[var(--portal-green-soft)] text-[var(--portal-ink)]' : 'text-[var(--portal-muted)] hover:bg-[var(--portal-canvas)] hover:text-[var(--portal-ink)]'}`}
          >
            <Icon size={18} aria-hidden="true" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

function usePortalBrand() {
  const { business } = usePortalAccess();
  return businessBrand(business, useStorefrontBranding());
}

function Brand() {
  const { name, logoUrl } = usePortalBrand();
  return (
    <Link href="/portal" className="flex min-w-0 items-center gap-3" aria-label={`${name} portal home`}>
      <StoreLogo url={logoUrl} size={40} className="rounded-xl" fallback={<span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--portal-solid)] text-sm font-bold text-white">{name.charAt(0).toUpperCase()}</span>} />
      <span className="min-w-0">
        <span className="line-clamp-2 break-words text-[15px] font-bold leading-tight tracking-tight text-[var(--portal-ink)]">{name}</span>
        <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.13em] text-[var(--portal-muted)]">Management</span>
      </span>
    </Link>
  );
}

function AccountCard() {
  const { business, me, membership } = usePortalAccess();
  return (
    <div className="shrink-0 rounded-xl bg-[var(--portal-canvas)] p-3.5">
      <div className="flex items-center gap-2 text-xs font-semibold text-[var(--portal-ink)]">
        <Store size={15} className="shrink-0 text-[var(--portal-green)]" aria-hidden="true" />
        {business?.name ?? 'Business workspace'}
      </div>
      <p className="mt-1.5 text-xs leading-5 text-[var(--portal-muted)]">
        {me ? `${me.name} · ${membership?.role ?? 'No active role'}` : 'Loading account access'}
      </p>
    </div>
  );
}

export default function PortalShell({ children }: { children: React.ReactNode }) {
  const access = usePortalAccess();
  const { name: brandName } = usePortalBrand();
  const needsBranch = access.membership?.role !== 'ADMIN';
  const unread = useUnreadCount(Boolean(access.me));
  const [menuOpen, setMenuOpen] = useState(false);

  let pageContent = children;
  if (access.authLoading || access.redirecting) {
    pageContent = <Loading label="Loading your workspace…" className="rounded-xl border bg-card p-5" />;
  } else if (access.contextError) {
    pageContent = (
      <section className="rounded-2xl border bg-card p-6" role="alert">
        <h1 className="text-lg font-semibold text-[var(--portal-ink)]">We couldn&apos;t load your workspace</h1>
        <p className="mt-2 text-sm text-[var(--portal-muted)]">{access.contextError}</p>
        <button type="button" onClick={access.reload} className="mt-4 rounded-xl bg-[var(--portal-solid)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--portal-solid-hover)]">
          Try again
        </button>
      </section>
    );
  } else if (access.me && access.me.memberships.length === 0) {
    pageContent = (
      <section className="rounded-2xl border bg-card p-6">
        <h1 className="text-lg font-semibold text-[var(--portal-ink)]">No business membership found</h1>
        <p className="mt-2 text-sm leading-6 text-[var(--portal-muted)]">Your signed-in account does not have an active Admin, Manager, or Staff membership.</p>
      </section>
    );
  } else if (access.contextLoading) {
    pageContent = <Loading label="Loading business and branch access…" className="rounded-xl border bg-card p-5" />;
  } else if (needsBranch && access.branches.length === 0) {
    pageContent = (
      <section className="rounded-2xl border bg-card p-6">
        <h1 className="text-lg font-semibold text-[var(--portal-ink)]">No active branch access</h1>
        <p className="mt-2 text-sm leading-6 text-[var(--portal-muted)]">Ask a business Admin to assign your membership to an active branch.</p>
      </section>
    );
  } else if (needsBranch && !access.selectedBranch) {
    pageContent = (
      <section className="rounded-2xl border bg-card p-6">
        <h1 className="text-lg font-semibold text-[var(--portal-ink)]">Choose a branch</h1>
        <p className="mt-2 text-sm leading-6 text-[var(--portal-muted)]">Select one of your assigned branches from the workspace header to continue.</p>
      </section>
    );
  }

  return (
    <div className="portal-theme">
      <div className="flex min-h-screen">
        {/* Sticky and as tall as the window, so only the list scrolls and the page keeps its own scroll. */}
        <aside className="sticky top-0 hidden h-dvh w-[252px] shrink-0 border-r bg-card px-4 py-6 lg:flex lg:flex-col print:hidden!">
          <div className="shrink-0 px-2"><Brand /></div>
          <div className="-mx-2 my-6 min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 [scrollbar-width:thin]"><PortalNavigation /></div>
          <AccountCard />
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="print:hidden! sticky top-0 z-30 flex min-h-[68px] flex-wrap items-center justify-between gap-2 border-b bg-card/95 px-4 py-2.5 backdrop-blur sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
                <SheetTrigger aria-label="Open menu" className="inline-flex size-11 items-center justify-center rounded-xl text-[var(--portal-ink)] hover:bg-[var(--portal-canvas)] lg:hidden"><Menu size={20} aria-hidden="true" /></SheetTrigger>
                <SheetContent side="left" className="portal-theme min-h-0! w-[288px]! bg-card! px-4 py-6 lg:hidden">
                  <SheetTitle className="sr-only">Portal menu</SheetTitle>
                  <div className="shrink-0 px-2"><Brand /></div>
                  <div className="-mx-2 my-6 min-h-0 flex-1 overflow-y-auto overscroll-contain px-2"><PortalNavigation onNavigate={() => setMenuOpen(false)} /></div>
                  <AccountCard />
                </SheetContent>
              </Sheet>
              <div className="hidden min-[420px]:block lg:hidden"><Brand /></div>
              <p className="hidden text-sm text-[var(--portal-muted)] lg:block"><span className="text-[var(--portal-ink)]">{brandName}</span><span className="mx-2">/</span>Workspace</p>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-1 sm:gap-2">
              {access.me && access.me.memberships.length > 1 && (
                <label className="sr-only" htmlFor="portal-business">Business</label>
              )}
              {access.me && access.me.memberships.length > 1 && (
                <SearchSelect
                  id="portal-business"
                  aria-label="Business"
                  value={access.selectedBusinessId ?? ''}
                  onChange={access.selectBusiness}
                  className="min-h-11 max-w-32 rounded-xl border bg-card px-3 py-2 text-xs font-medium text-[var(--portal-text)] sm:max-w-52"
                  options={access.me.memberships.map((item, index) => ({ value: item.businessId, label: `${access.businessNames[item.businessId] ?? `Business ${index + 1}`} · ${item.role}` }))}
                />
              )}
              {access.branches.length > 0 && (
                <>
                  <label className="sr-only" htmlFor="portal-branch">Branch</label>
                  <SearchSelect
                    id="portal-branch"
                    aria-label="Branch"
                    value={access.selectedBranchId ?? ''}
                    onChange={(value) => access.selectBranch(value || null)}
                    disabled={access.contextLoading}
                    placeholder="Select branch"
                    className="min-h-11 max-w-32 rounded-xl border bg-card px-3 py-2 text-xs font-medium text-[var(--portal-text)] sm:max-w-56"
                    options={[...(access.membership?.role === 'ADMIN' ? [{ value: '', label: 'All branches' }] : []), ...access.branches.map((branch) => ({ value: branch.id, label: branch.name }))]}
                  />
                </>
              )}
              {access.membership && <span className="hidden rounded-full bg-[var(--portal-green-soft)] px-3 py-2 text-[11px] font-semibold text-[var(--portal-ink)] sm:inline">{access.membership.role}</span>}
              <ThemeToggle className="rounded-xl! text-[var(--portal-muted)]" />
              <Link href="/portal/notifications" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'} className="relative inline-flex size-11 items-center justify-center rounded-xl text-[var(--portal-muted)] hover:bg-[var(--portal-canvas)] hover:text-[var(--portal-ink)]">
                <Bell size={17} aria-hidden="true" />
                {unread > 0 && <span className="absolute right-1 top-1 min-w-4 rounded-full bg-[var(--portal-solid-hover)] px-1 text-center text-[10px] font-bold leading-4 text-white">{unread > 99 ? '99+' : unread}</span>}
              </Link>
              <button type="button" disabled={access.signingOut} onClick={access.signOut} className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-[var(--portal-muted)] hover:bg-[var(--portal-canvas)] hover:text-[var(--portal-ink)]" aria-label="Sign out">
                <LogOut size={15} aria-hidden="true" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </div>
          </header>

          <main id="main" className="w-full flex-1 px-4 py-7 sm:px-6 sm:py-9 lg:px-8">
            {/* Another business starts with a fresh page, so nothing of the old one stays on it. */}
            <Fragment key={access.selectedBusinessId}>{pageContent}</Fragment>
          </main>
        </div>
      </div>
    </div>
  );
}
