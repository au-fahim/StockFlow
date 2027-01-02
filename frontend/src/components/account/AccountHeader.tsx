'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import NotificationMenu from '@/components/shared/NotificationMenu';
import { useCustomerLogout, useSession } from '@/hook/auth.hook';
import { loginPath } from '@/libs/nextPath';
import { small } from './ui';

export default function AccountHeader() {
  const router = useRouter();
  const { me, status } = useSession();
  const logout = useCustomerLogout();

  useEffect(() => {
    if (status === 'out') router.replace(loginPath());
  }, [status, router]);

  return (
    <div className="mb-4">
      <div className="w-16 h-16 bg-well rounded-full flex items-center justify-center text-xl font-bold mb-4">
        {me?.name[0]?.toUpperCase() ?? ''}
      </div>
      <h2 className="font-display text-2xl">{me?.name ?? 'My account'}</h2>
      <p className="text-muted text-sm break-all">{me?.email}</p>
      <div className="mt-3 flex gap-2">
        <NotificationMenu
          href="/dashboard/user/notifications"
          enabled={Boolean(me)}
          className={`${small} flex min-h-11 min-w-11 items-center justify-center gap-1.5 data-popup-open:bg-well`}
          badgeClassName="rounded-full bg-accent px-1.5 text-xs text-primary-foreground"
        />
        <button type="button" className={small} disabled={logout.isPending} onClick={() => logout.mutate()}>
          Sign out
        </button>
      </div>
    </div>
  );
}
