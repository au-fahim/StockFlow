'use client';

import { actionClass, Card, dateTime, Message, PageHeader, Pager, secondaryClass } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import { useMarkAllNotificationsRead, useMarkNotificationRead, useNotifications, useRemoveNotification } from '@/hook/notification.hook';
import { useExistingPage, usePaging } from '@/hook/paging.hook';
import { confirmAction } from '@/libs/confirm';
import { notify } from '@/libs/notify';
import { Loading } from '@/components/ui/States';

export default function PortalNotificationsPage() {
  const paging = usePaging();
  const notes = useNotifications(paging.page);
  const { data, error, isPending, refetch } = notes;
  useExistingPage(notes, paging);
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const remove = useRemoveNotification();
  const busy = markRead.isPending || markAllRead.isPending || remove.isPending;

  const confirmRemove = async (id: string) => {
    if (await confirmAction('Delete this notification?', 'Delete', true)) remove.mutate(id, { onSuccess: () => notify.success('Notification deleted.') });
  };

  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader eyebrow="Workspace" title="Notifications" description="Orders, returns and other updates for you.">
        <button type="button" className={secondaryClass} disabled={busy || !data?.data.some((item) => !item.readAt)} onClick={() => markAllRead.mutate(undefined, { onSuccess: () => notify.success('All notifications marked as read.') })}>Mark all as read</button>
      </PageHeader>
      <Card title="Latest">
        {isPending && <Loading label="Loading your notifications…" />}
        {error && !data && <ErrorState error={error} onRetry={() => void refetch()} className="p-5" />}
        {data?.data.length === 0 && <Message>You have no notifications.</Message>}
        <ul className="divide-y">
          {data?.data.map((item) => (
            <li key={item.id} className={`flex flex-wrap items-start justify-between gap-3 px-5 py-4 ${item.readAt ? '' : 'bg-[var(--portal-green-soft)]/50'}`}>
              <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-[var(--portal-ink)]">{item.title}</p><p className="mt-1 text-sm">{item.message}</p><p className="mt-1 text-xs text-[var(--portal-muted)]">{dateTime(item.createdAt)}</p></div>
              <div className="flex gap-1.5">
                {!item.readAt && <button type="button" className={actionClass} disabled={busy} onClick={() => markRead.mutate(item.id, { onSuccess: () => notify.success('Marked as read.') })}>Mark as read</button>}
                <button type="button" className={actionClass} disabled={busy} onClick={() => void confirmRemove(item.id)}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
        <Pager meta={data?.meta ?? null} onPage={paging.goTo} />
      </Card>
    </div>
  );
}
