'use client';

import Link from 'next/link';
import ErrorState from '@/components/shared/ErrorState';
import { useProfile } from '@/hook/customer.hook';

const sections = [
  { href: '/dashboard/user/orders', title: 'My orders', description: 'Review purchases, cancel eligible orders, or request a return.' },
  { href: '/dashboard/user/wishlist', title: 'Wishlist', description: 'Keep products you want to revisit in one place.' },
  { href: '/dashboard/user/addresses', title: 'Saved addresses', description: 'Manage delivery details for future orders.' },
  { href: '/dashboard/user/cards', title: 'Saved cards', description: 'See or remove the cards you saved for faster payment.' },
  { href: '/dashboard/user/notifications', title: 'Notifications', description: 'See updates about your orders and returns.' },
  { href: '/dashboard/user/profile', title: 'Profile settings', description: 'Update your details, password, and signed-in devices.' },
];

export default function UserDashboard() {
  const { data, error, refetch } = useProfile();

  return (
    <section>
      <p className="eyebrow mb-2">Customer account</p>
      <h1 className="font-display text-4xl">{data ? `Welcome, ${data.name}` : 'Your account'}</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">Manage your orders and account details from one place.</p>
      {error && !data && <ErrorState error={error} onRetry={() => void refetch()} className="mt-4 rounded-xl border border-line bg-card p-4 text-muted" />}
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {sections.map((section) => (
          <Link key={section.href} href={section.href} className="rounded-2xl border border-line bg-card p-5 transition-colors hover:border-accent">
            <h2 className="text-lg font-semibold">{section.title}</h2>
            <p className="mt-2 text-sm leading-6 text-muted">{section.description}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
