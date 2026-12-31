'use client';

import { useState } from 'react';
import { Bell } from 'lucide-react';
import { useNotifications } from '@/hook/useNotifications';
import { useSubmit } from '@/hook/useRemote';
import { panel, small } from './ui';
import { Empty, Loading } from '@/components/ui/States';

export default function NotificationList() {
  const [page, setPage] = useState(1);
  const { data, error: loadError, loading, markRead, markAllRead, remove } = useNotifications(page);
  const { submit, busy } = useSubmit();
  return (
    <div className="space-y-3">
      {loadError && <p role="alert" className={panel}>{loadError}</p>}
      <button type="button" className={small} disabled={busy || !data?.some((note) => !note.readAt)} onClick={() => void submit(markAllRead, 'All marked as read.')}>Mark all as read</button>
      {loading && <Loading label="Loading…" className="py-2" />}
      {data?.length === 0 && <Empty icon={Bell} className={panel}>{page === 1 ? 'You have no notifications.' : 'No more notifications.'}</Empty>}
      {data?.map((note) => (
        <article key={note.id} className={`${panel} flex flex-wrap items-start gap-2 text-sm`}>
          <div className={`min-w-48 flex-1 ${note.readAt ? 'text-muted' : ''}`}><p className="font-bold">{note.title}</p><p>{note.message}</p><p className="mt-1 text-xs text-muted">{new Date(note.createdAt).toLocaleString()}</p></div>
          {!note.readAt && <button type="button" className={small} disabled={busy} onClick={() => void submit(() => markRead(note.id), 'Marked as read.')}>Mark as read</button>}
          <button type="button" className={small} disabled={busy} onClick={() => void submit(() => remove(note.id), 'Notification deleted.')}>Delete</button>
        </article>
      ))}
      <div className="flex justify-between"><button type="button" className={small} disabled={page === 1} onClick={() => setPage(page - 1)}>Newer</button><button type="button" className={small} disabled={(data?.length ?? 0) < 20} onClick={() => setPage(page + 1)}>Older</button></div>
    </div>
  );
}
