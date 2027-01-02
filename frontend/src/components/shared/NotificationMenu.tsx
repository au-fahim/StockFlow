'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Popover } from '@base-ui/react/popover';
import { Bell } from 'lucide-react';
import ErrorState from '@/components/shared/ErrorState';
import { Loading } from '@/components/ui/States';
import { useLatestNotifications, useMarkNotificationRead, useUnreadCount } from '@/hook/notification.hook';
import type { AppNotification } from '@/types/notification.type';

interface NotificationMenuProps {
  /** The page with every notification. */
  href: string;
  enabled: boolean;
  className: string;
  badgeClassName: string;
}

const time = (value: string) => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function Note({ note }: { note: AppNotification }) {
  const markRead = useMarkNotificationRead();
  const unread = !note.readAt;
  return (
    <li>
      <button
        type="button"
        aria-disabled={!unread || markRead.isPending}
        title={unread ? 'Mark as read' : undefined}
        onClick={() => { if (unread && !markRead.isPending) markRead.mutate(note.id); }}
        className={`flex w-full gap-3 px-4 py-3 text-left text-sm ${unread ? 'hover:bg-secondary' : 'cursor-default'}`}
      >
        <span className={`mt-1.5 size-2 shrink-0 rounded-full ${unread ? 'bg-primary' : ''}`}>{unread && <span className="sr-only">Unread.</span>}</span>
        <span className="min-w-0 flex-1">
          <span className={`block break-words ${unread ? 'font-semibold' : 'font-medium'}`}>{note.title}</span>
          <span className="mt-0.5 line-clamp-2 break-words text-muted-foreground">{note.message}</span>
          <time dateTime={note.createdAt} className="mt-1 block text-xs text-muted-foreground">{time(note.createdAt)}</time>
        </span>
      </button>
    </li>
  );
}

/** The bell with the unread count. It opens the latest notifications, and closes on a second click or a click outside. */
export default function NotificationMenu({ href, enabled, className, badgeClassName }: NotificationMenuProps) {
  const [open, setOpen] = useState(false);
  const unread = useUnreadCount(enabled);
  const latest = useLatestNotifications(enabled && open);

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'} className={className}>
        <Bell size={17} aria-hidden="true" />
        {unread > 0 && <span aria-hidden="true" className={badgeClassName}>{unread > 99 ? '99+' : unread}</span>}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner align="end" sideOffset={8} collisionPadding={12} className="z-[60]">
          <Popover.Popup className="flex max-h-(--available-height) w-[min(22rem,calc(100vw-1.5rem))] origin-(--transform-origin) flex-col overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-lg outline-none transition-[opacity,scale] duration-150 ease-out-soft data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <Popover.Title className="shrink-0 border-b px-4 py-3 font-semibold">Notifications</Popover.Title>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {latest.isPending && <Loading label="Loading your notifications…" className="p-4" />}
              {latest.isError && !latest.data && <ErrorState error={latest.error} onRetry={() => void latest.refetch()} className="p-4" />}
              {latest.data?.data.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted-foreground">You have no notifications.</p>}
              {latest.data && latest.data.data.length > 0 && <ul className="divide-y">{latest.data.data.map((note) => <Note key={note.id} note={note} />)}</ul>}
            </div>
            <div className="shrink-0 border-t p-3">
              <Link href={href} onClick={() => setOpen(false)} className="flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90">See All</Link>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
