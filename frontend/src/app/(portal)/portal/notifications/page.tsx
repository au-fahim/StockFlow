'use client';

import { useState } from 'react';
import { actionClass, Card, dateTime, Message, Notice, PageHeader, secondaryClass } from '@/components/portal/ui';
import { useNotifications } from '@/hook/useNotifications';
import { useSubmit } from '@/hook/useRemote';
import { Loading } from '@/components/ui/States';

export default function PortalNotificationsPage() {
  const [page, setPage] = useState(1);
  const { data, error: loadError, loading, markRead, markAllRead, remove } = useNotifications(page);
  const { submit, busy } = useSubmit();
  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader eyebrow="Workspace" title="Notifications" description="Orders, returns and other updates for you.">
        <button type="button" className={secondaryClass} disabled={busy || !data?.some((item) => !item.readAt)} onClick={() => void submit(markAllRead, 'All notifications marked as read.')}>Mark all as read</button>
      </PageHeader>
      <Notice error={loadError} />
      <Card title="Latest">
        {loading && <Loading label="Loading…" />}
        {data?.length === 0 && <Message>{page === 1 ? 'You have no notifications.' : 'No more notifications.'}</Message>}
        <ul className="divide-y">
          {data?.map((item) => (
            <li key={item.id} className={`flex flex-wrap items-start justify-between gap-3 px-5 py-4 ${item.readAt ? '' : 'bg-[var(--portal-green-soft)]/50'}`}>
              <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-[var(--portal-ink)]">{item.title}</p><p className="mt-1 text-sm">{item.message}</p><p className="mt-1 text-xs text-[var(--portal-muted)]">{dateTime(item.createdAt)}</p></div>
              <div className="flex gap-1.5">
                {!item.readAt && <button type="button" className={actionClass} disabled={busy} onClick={() => void submit(() => markRead(item.id), 'Marked as read.')}>Mark as read</button>}
                <button type="button" className={actionClass} disabled={busy} onClick={() => void submit(() => remove(item.id), 'Notification deleted.')}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
        {(page > 1 || Boolean(data?.length)) && <div className="flex justify-between border-t px-5 py-3"><button type="button" className={actionClass} disabled={page === 1} onClick={() => setPage(page - 1)}>Newer</button><button type="button" className={actionClass} disabled={(data?.length ?? 0) < 20} onClick={() => setPage(page + 1)}>Older</button></div>}
      </Card>
    </div>
  );
}
