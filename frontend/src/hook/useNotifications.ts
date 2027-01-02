'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRemote } from '@/hook/useRemote';
import { api, type AppNotification } from '@/libs/api';
import { onLive } from '@/libs/live';

const CHANGED = 'stockflow:notifications';

/** Unread badge: live through the socket, with polling as the fallback. */
export function useUnreadCount(enabled: boolean) {
  const [count, setCount] = useState(0);
  const last = useRef<number | null>(null);
  const load = useCallback(async () => {
    const result = await api<{ count: number }>('/notifications/unread-count').catch(() => null);
    if (!result) return false;
    const changed = last.current !== null && last.current !== result.count;
    last.current = result.count;
    setCount(result.count);
    return changed;
  }, []);
  useEffect(() => {
    if (!enabled) return;
    const refresh = () => void load();
    // Open lists do not poll, so tell them when polling finds a different count.
    const poll = async () => {
      if (await load()) window.dispatchEvent(new Event(CHANGED));
    };
    refresh();
    const timer = setInterval(() => void poll(), 30_000);
    window.addEventListener(CHANGED, refresh);
    const stopLive = onLive(['notification.created'], () => window.dispatchEvent(new Event(CHANGED)));
    return () => {
      clearInterval(timer);
      window.removeEventListener(CHANGED, refresh);
      stopLive();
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
