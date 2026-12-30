'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { io } from 'socket.io-client';
import { api, type Me } from '@/libs/api';
import { panel, small } from './ui';

interface Note {
  id: string;
  title: string;
  message: string;
  readAt: string | null;
}

export default function AccountHeader() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);

  const load = useCallback(() => {
    api<Note[]>('/notifications').then(setNotes).catch(() => undefined);
    api<{ count: number }>('/notifications/unread-count')
      .then((r) => setUnread(r.count))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    api<Me>('/auth/me')
      .then(setMe)
      .catch(() => router.replace('/login'));
  }, [router]);

  useEffect(() => {
    if (!me) return;
    load();
    // Polling is the fallback; the socket delivers new notifications immediately.
    const timer = setInterval(load, 30_000);
    const url = process.env.NEXT_PUBLIC_SOCKET_URL;
    const socket = url
      ? io(url, {
          auth: (send) => {
            api<{ token: string }>('/auth/socket-token')
              .then(send)
              .catch(() => send({}));
          },
        })
      : null;
    socket?.on('notification.created', load);
    return () => {
      clearInterval(timer);
      socket?.disconnect();
    };
  }, [me, load]);

  const read = async (id: string) => {
    await api(`/notifications/${id}/read`, 'PATCH');
    load();
  };
  const logout = async () => {
    await api('/auth/logout', 'POST');
    window.location.assign('/login');
  };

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
          {unread > 0 && <span className="bg-accent text-white rounded-full px-1.5 text-xs">{unread}</span>}
        </button>
        <button type="button" className={small} onClick={logout}>
          Sign out
        </button>
        {open && (
          <ul className={`${panel} !p-2 absolute left-0 top-full z-30 mt-2 w-72 max-h-80 overflow-auto shadow-lg`}>
            {notes.length === 0 && <li className="p-2 text-sm text-muted">No notifications yet</li>}
            {notes.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => read(n.id)} className={`w-full text-left p-2 rounded hover:bg-well text-sm ${n.readAt ? 'text-muted' : ''}`}>
                  <span className="block font-semibold">{n.title}</span>
                  {n.message}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
