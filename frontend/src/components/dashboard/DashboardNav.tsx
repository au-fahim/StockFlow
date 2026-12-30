"use client";

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const groups = [
  {
    title: 'User Menu',
    links: [
      { href: '/dashboard/user', label: 'Overview' },
      { href: '/dashboard/user/orders', label: 'My Orders' },
      { href: '/dashboard/user/wishlist', label: 'Wishlist' },
      { href: '/dashboard/user/cards', label: 'Saved cards' },
      { href: '/dashboard/user/addresses', label: 'Saved Addresses' },
      { href: '/dashboard/user/notifications', label: 'Notifications' },
      { href: '/dashboard/user/profile', label: 'Profile Settings' },
    ],
  },
];

export default function DashboardNav() {
  const pathname = usePathname();
  const current = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const strip = current.current?.parentElement;
    if (strip) strip.scrollLeft = current.current!.offsetLeft - strip.offsetLeft - 24;
  }, [pathname]);

  return (
    <nav className="space-y-2" aria-label="Dashboard">
      {groups.map((group, gi) => (
        <div key={group.title}>
          <div
            className={`eyebrow mb-3 mt-8 hidden md:block ${gi > 0 ? 'pt-4 border-t border-line' : ''}`}
          >
            {group.title}
          </div>
          <div className="no-scrollbar -mx-6 mt-6 flex gap-1 overflow-x-auto px-6 md:mx-0 md:mt-0 md:block md:px-0">
          {group.links.map((link) => {
            const active = pathname === link.href || (link.href !== '/dashboard/user' && pathname.startsWith(`${link.href}/`));
            return (
              <Link
                key={link.href}
                href={link.href}
                ref={active ? current : undefined}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-11 shrink-0 items-center whitespace-nowrap px-4 py-2.5 rounded-full text-sm transition-colors ${
                  active ? 'bg-well font-bold' : 'hover:bg-well'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
          </div>
        </div>
      ))}
    </nav>
  );
}
