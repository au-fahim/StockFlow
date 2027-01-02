'use client';

import Link from 'next/link';
import { Bell } from 'lucide-react';
import ErrorState from '@/components/shared/ErrorState';
import PageButtons from '@/components/shared/PageButtons';
import { Empty, Loading } from '@/components/ui/States';
import { useMarkAllNotificationsRead, useMarkNotificationRead, useNotifications, useRemoveNotification } from '@/hook/notification.hook';
import { useExistingPage, usePaging } from '@/hook/paging.hook';
import { confirmAction } from '@/libs/confirm';
import { notify } from '@/libs/notify';
import { panel, small } from './ui';

export default function NotificationList() {
  const paging = usePaging();
  const notes = useNotifications(paging.page);
  useExistingPage(notes, paging);
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const remove = useRemoveNotification();
  const busy = markRead.isPending || markAllRead.isPending || remove.isPending;

  const confirmRemove = async (id: string) => {
    if (await confirmAction('Delete this notification?', 'Delete', true)) remove.mutate(id, { onSuccess: () => notify.success('Notification deleted.') });
  };

  return (
    <div data-paged className="scroll-mt-24 space-y-3">
      <button type="button" className={small} disabled={busy || !notes.data?.data.some((note) => !note.readAt)} onClick={() => markAllRead.mutate(undefined, { onSuccess: () => notify.success('All marked as read.') })}>Mark all as read</button>
      {notes.isPending && <Loading label="Loading your notifications…" className="py-2" />}
      {notes.isError && !notes.data && <ErrorState error={notes.error} onRetry={() => void notes.refetch()} className={panel} />}
      {notes.data?.data.length === 0 && <Empty icon={Bell} className={panel}>You have no notifications. <Link href="/dashboard/user/orders" className="font-medium text-ink underline">See your orders</Link></Empty>}
      {notes.data?.data.map((note) => (
        <article key={note.id} className={`${panel} flex flex-wrap items-start gap-2 text-sm`}>
          <div className={`min-w-48 flex-1 ${note.readAt ? 'text-muted' : ''}`}><p className="font-bold">{note.title}</p><p>{note.message}</p><p className="mt-1 text-xs text-muted">{new Date(note.createdAt).toLocaleString()}</p></div>
          {!note.readAt && <button type="button" className={small} disabled={busy} onClick={() => markRead.mutate(note.id, { onSuccess: () => notify.success('Marked as read.') })}>Mark as read</button>}
          <button type="button" className={small} disabled={busy} onClick={() => void confirmRemove(note.id)}>Delete</button>
        </article>
      ))}
      <PageButtons label="Pages of your notifications" meta={notes.data?.meta} onPage={paging.goTo} />
    </div>
  );
}
