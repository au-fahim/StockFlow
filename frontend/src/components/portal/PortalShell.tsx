'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowLeftRight, BarChart3, Bell, Boxes, Building2, ClipboardList, LayoutDashboard, LogOut, MapPin, RotateCcw, ScrollText, Settings, ShieldCheck, ShoppingCart, Sparkles, Store, Tags, Truck, UsersRound } from 'lucide-react';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { useUnreadCount } from '@/hook/useNotifications';

function PortalNavigation({ compact = false }: { compact?: boolean }) {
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
    <nav aria-label="Portal navigation" className={compact ? 'flex items-center gap-2' : 'space-y-1'}>
      {!compact && <p className="px-3 pb-2 pt-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--portal-muted)]">Workspace</p>}
      {items.map(({ href, label, icon: Icon }) => {
        const active = href === '/portal' ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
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

function Brand() {
  return (
    <Link href="/portal" className="flex items-center gap-3" aria-label="StockFlow portal home">
      <span className="flex size-10 items-center justify-center rounded-xl bg-[var(--portal-ink)] text-sm font-bold text-white">S</span>
      <span>
        <span className="block text-[15px] font-bold leading-tight tracking-tight text-[var(--portal-ink)]">StockFlow</span>
        <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.13em] text-[var(--portal-muted)]">Management</span>
      </span>
    </Link>
  );
}

export default function PortalShell({ children }: { children: React.ReactNode }) {
  const access = usePortalAccess();
  const needsBranch = access.membership?.role !== 'ADMIN';
  const unread = useUnreadCount(Boolean(access.me));

  let pageContent = children;
  if (access.authLoading || access.redirecting) {
    pageContent = <p className="rounded-xl border bg-white p-5 text-sm text-[var(--portal-muted)]" role="status">Loading your StockFlow workspace…</p>;
  } else if (access.contextError) {
    pageContent = (
      <section className="rounded-2xl border bg-white p-6" role="alert">
        <h1 className="text-lg font-semibold text-[var(--portal-ink)]">We couldn&apos;t load your workspace</h1>
        <p className="mt-2 text-sm text-[var(--portal-muted)]">{access.contextError}</p>
        <button type="button" onClick={access.reload} className="mt-4 rounded-xl bg-[var(--portal-ink)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--portal-green)]">
          Try again
        </button>
      </section>
    );
  } else if (access.me && access.me.memberships.length === 0) {
    pageContent = (
      <section className="rounded-2xl border bg-white p-6">
        <h1 className="text-lg font-semibold text-[var(--portal-ink)]">No business membership found</h1>
        <p className="mt-2 text-sm leading-6 text-[var(--portal-muted)]">Your signed-in account does not have an active Admin, Manager, or Staff membership.</p>
      </section>
    );
  } else if (access.contextLoading) {
    pageContent = <p className="rounded-xl border bg-white p-5 text-sm text-[var(--portal-muted)]" role="status">Loading business and branch access…</p>;
  } else if (needsBranch && access.branches.length === 0) {
    pageContent = (
      <section className="rounded-2xl border bg-white p-6">
        <h1 className="text-lg font-semibold text-[var(--portal-ink)]">No active branch access</h1>
        <p className="mt-2 text-sm leading-6 text-[var(--portal-muted)]">Ask a business Admin to assign your membership to an active branch.</p>
      </section>
    );
  } else if (needsBranch && !access.selectedBranch) {
    pageContent = (
      <section className="rounded-2xl border bg-white p-6">
        <h1 className="text-lg font-semibold text-[var(--portal-ink)]">Choose a branch</h1>
        <p className="mt-2 text-sm leading-6 text-[var(--portal-muted)]">Select one of your assigned branches from the workspace header to continue.</p>
      </section>
    );
  }

  return (
    <div className="portal-theme">
      <div className="flex min-h-screen">
        <aside className="hidden w-[252px] shrink-0 border-r bg-white px-4 py-6 lg:flex lg:flex-col print:hidden!">
          <div className="px-2"><Brand /></div>
          <div className="mt-10"><PortalNavigation /></div>
          <div className="mt-auto rounded-xl bg-[var(--portal-canvas)] p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--portal-ink)]">
              <Store size={15} className="text-[var(--portal-green)]" aria-hidden="true" />
              {access.business?.name ?? 'Business workspace'}
            </div>
            <p className="mt-1.5 text-xs leading-5 text-[var(--portal-muted)]">
              {access.me ? `${access.me.name} · ${access.membership?.role ?? 'No active role'}` : 'Loading account access'}
            </p>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="print:hidden! sticky top-0 z-30 flex min-h-[68px] flex-wrap items-center justify-between gap-2 border-b bg-white/95 px-4 py-2.5 backdrop-blur sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <div className="lg:hidden"><Brand /></div>
              <p className="hidden text-sm text-[var(--portal-muted)] lg:block"><span className="text-[var(--portal-ink)]">StockFlow</span><span className="mx-2">/</span>Workspace</p>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              {access.me && access.me.memberships.length > 1 && (
                <label className="sr-only" htmlFor="portal-business">Business</label>
              )}
              {access.me && access.me.memberships.length > 1 && (
                <select
                  id="portal-business"
                  aria-label="Business"
                  value={access.selectedBusinessId ?? ''}
                  onChange={(event) => access.selectBusiness(event.target.value)}
                  className="max-w-36 rounded-xl border bg-white px-3 py-2 text-xs font-medium text-[var(--portal-text)] sm:max-w-52"
                >
                  {access.me.memberships.map((item, index) => (
                    <option key={item.id} value={item.businessId}>
                      {access.businessNames[item.businessId] ?? `Business ${index + 1}`} · {item.role}
                    </option>
                  ))}
                </select>
              )}
              {access.branches.length > 0 && (
                <>
                  <label className="sr-only" htmlFor="portal-branch">Branch</label>
                  <select
                    id="portal-branch"
                    aria-label="Branch"
                    value={access.selectedBranchId ?? ''}
                    onChange={(event) => access.selectBranch(event.target.value || null)}
                    disabled={access.contextLoading}
                    className="max-w-40 rounded-xl border bg-white px-3 py-2 text-xs font-medium text-[var(--portal-text)] sm:max-w-56"
                  >
                    {access.membership?.role === 'ADMIN' ? <option value="">All branches</option> : <option value="">Select branch</option>}
                    {access.branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
                  </select>
                </>
              )}
              {access.membership && <span className="rounded-full bg-[var(--portal-green-soft)] px-3 py-2 text-[11px] font-semibold text-[var(--portal-ink)]">{access.membership.role}</span>}
              <Link href="/portal/notifications" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'} className="relative rounded-xl p-2 text-[var(--portal-muted)] hover:bg-[var(--portal-canvas)] hover:text-[var(--portal-ink)]">
                <Bell size={17} aria-hidden="true" />
                {unread > 0 && <span className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-[var(--portal-green)] px-1 text-center text-[10px] font-bold leading-4 text-white">{unread > 99 ? '99+' : unread}</span>}
              </Link>
              <button type="button" onClick={() => void access.signOut()} className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-[var(--portal-muted)] hover:bg-[var(--portal-canvas)] hover:text-[var(--portal-ink)]" aria-label="Sign out">
                <LogOut size={15} aria-hidden="true" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </div>
          </header>

          <div className="overflow-x-auto border-b bg-white px-4 py-2.5 lg:hidden sm:px-6 print:hidden!">
            <PortalNavigation compact />
          </div>

          <main id="main" className="w-full flex-1 px-4 py-7 sm:px-6 sm:py-9 lg:px-8">
            {pageContent}
          </main>
        </div>
      </div>
    </div>
  );
}
