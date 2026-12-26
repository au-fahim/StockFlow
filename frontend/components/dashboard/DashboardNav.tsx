'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useDashboard } from './DashboardContext';

interface NavLink {
  href: string;
  label: string;
  roles?: Array<'ADMIN' | 'MANAGER' | 'STAFF'>;
}

interface NavGroup {
  title: string;
  links: NavLink[];
}

const USER_GROUP: NavGroup = {
  title: 'User Menu',
  links: [
    { href: '/dashboard/user', label: 'Overview' },
    { href: '/dashboard/user/orders', label: 'My Orders' },
    { href: '/dashboard/user/wishlist', label: 'Wishlist' },
    { href: '/dashboard/user/addresses', label: 'Saved Addresses' },
    { href: '/dashboard/user/profile', label: 'Profile Settings' },
  ],
};

const WORKSPACE_GROUP: NavGroup = {
  title: 'Operations & Admin',
  links: [
    { href: '/dashboard/admin', label: 'Admin Overview', roles: ['ADMIN', 'MANAGER'] },
    { href: '/dashboard/admin/orders', label: 'Order Queue', roles: ['ADMIN', 'MANAGER', 'STAFF'] },
    { href: '/dashboard/admin/inventory', label: 'Branch Inventory', roles: ['ADMIN', 'MANAGER', 'STAFF'] },
    { href: '/dashboard/admin/returns', label: 'Returns & Refunds', roles: ['ADMIN', 'MANAGER', 'STAFF'] },
    { href: '/dashboard/admin/users', label: 'Branches & Team', roles: ['ADMIN', 'MANAGER'] },
    { href: '/dashboard/admin/analytics', label: 'Reports & CSV', roles: ['ADMIN', 'MANAGER'] },
    { href: '/dashboard/admin/items', label: 'Catalog & Items', roles: ['ADMIN', 'MANAGER'] },
  ],
};

export default function DashboardNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { role, loading } = useDashboard();

  const workspaceLinks = WORKSPACE_GROUP.links.filter((link) => {
    if (!role) return false;
    return !link.roles || link.roles.includes(role);
  });

  const groups: NavGroup[] = [
    USER_GROUP,
    ...(workspaceLinks.length > 0 ? [{ title: WORKSPACE_GROUP.title, links: workspaceLinks }] : []),
  ];

  return (
    <nav className="space-y-2" aria-label="Dashboard">
      {!loading && role ? (
        <div className="mb-2 px-4 py-1.5 rounded-full bg-accent/10 text-accent text-xs font-semibold inline-block">
          Role: {role}
        </div>
      ) : null}
      {groups.map((group, gi) => (
        <div key={group.title}>
          <div
            className={`eyebrow mb-3 mt-6 ${gi > 0 ? 'pt-4 border-t border-line' : ''}`}
          >
            {group.title}
          </div>
          {group.links.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={onNavigate}
                aria-current={active ? 'page' : undefined}
                className={`block px-4 py-2.5 rounded-full text-sm transition-colors ${
                  active ? 'bg-well font-bold text-ink' : 'text-ink/85 hover:bg-well'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
