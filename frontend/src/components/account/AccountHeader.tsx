'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { useMarkNotificationRead, useNotifications, useUnreadCount } from '@/hook/notification.hook';
import { useCustomerLogout, useSession } from '@/hook/auth.hook';
import { loginPath } from '@/libs/nextPath';
import { panel, small } from './ui';

export default function AccountHeader() {
  const router = useRouter();
  const { me, status } = useSession();
  const logout = useCustomerLogout();
  const unread = useUnreadCount(Boolean(me));
  const notes = useNotifications(1, Boolean(me)).data ?? [];
  const markRead = useMarkNotificationRead();
  const [open, setOpen] = useState(false);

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
      <div className="relative mt-3 flex gap-2">
        <button type="button" className={`${small} flex items-center gap-1.5`} onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`Notifications, ${unread} unread`}>
          <Bell size={16} />
          {unread > 0 && <span className="bg-accent text-primary-foreground rounded-full px-1.5 text-xs">{unread}</span>}
        </button>
        <button type="button" className={small} disabled={logout.isPending} onClick={() => logout.mutate()}>
          Sign out
        </button>
        {open && (
          <ul className={`${panel} !p-2 absolute left-0 top-full z-30 mt-2 w-72 max-h-80 overflow-auto shadow-lg`}>
            {notes.length === 0 && <li className="p-2 text-sm text-muted">No notifications yet</li>}
            {notes.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => markRead.mutate(n.id)} className={`w-full text-left p-2 rounded hover:bg-well text-sm ${n.readAt ? 'text-muted' : ''}`}>
                  <span className="block font-semibold">{n.title}</span>
                  {n.message}
                </button>
              </li>
            ))}
            <li><Link href="/dashboard/user/notifications" onClick={() => setOpen(false)} className="block p-2 text-center text-sm font-semibold underline">See all</Link></li>
          </ul>
        )}
      </div>
    </div>
  );
}
