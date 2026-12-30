'use client';

import { useCallback, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useRemote } from '@/hook/useRemote';
import { api, type AppNotification } from '@/libs/api';

const CHANGED = 'stockflow:notifications';

/** Unread badge: live through the socket, with polling as the fallback. */
export function useUnreadCount(enabled: boolean) {
  const [count, setCount] = useState(0);
  const load = useCallback(() => {
    api<{ count: number }>('/notifications/unread-count').then((result) => setCount(result.count)).catch(() => undefined);
  }, []);
  useEffect(() => {
    if (!enabled) return;
    load();
    const timer = setInterval(load, 30_000);
    window.addEventListener(CHANGED, load);
    const url = process.env.NEXT_PUBLIC_SOCKET_URL;
    const socket = url
      ? io(url, { auth: (send) => { api<{ token: string }>('/auth/socket-token').then(send).catch(() => send({})); } })
      : null;
    socket?.on('notification.created', () => window.dispatchEvent(new Event(CHANGED)));
    return () => {
      clearInterval(timer);
      window.removeEventListener(CHANGED, load);
      socket?.disconnect();
    };
  }, [enabled, load]);
  return count;
}

/** One page of notifications. The API returns no page count, so callers page until a page is short. */
export function useNotifications(page: number) {
  const list = useRemote<AppNotification[]>(`/notifications?page=${page}`);
  const { reload } = list;
  useEffect(() => {
    window.addEventListener(CHANGED, reload);
    return () => window.removeEventListener(CHANGED, reload);
  }, [reload]);
  const change = async (path: string, method: string) => {
    await api(`/notifications${path}`, method);
    window.dispatchEvent(new Event(CHANGED));
  };
  return {
    ...list,
    markRead: (id: string) => change(`/${id}/read`, 'PATCH'),
    markAllRead: () => change('/read-all', 'POST'),
    remove: (id: string) => change(`/${id}`, 'DELETE'),
  };
}
