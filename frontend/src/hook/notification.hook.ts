'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import * as notificationApi from '@/api/notification.api';
import { onLive } from '@/libs/live';
import { notificationKeys } from '@/libs/query-keys';

const POLL_MS = 30_000;
const PAGE_SIZE = 20;
const LATEST = { page: 1, limit: 6 };

/** Unread badge: live through the socket, with polling as the fallback. */
export function useUnreadCount(enabled: boolean) {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: notificationKeys.unreadCount(),
    queryFn: notificationApi.getUnreadCount,
    enabled,
    staleTime: 0,
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: true,
  });
  const count = data?.count;

  useEffect(() => {
    if (!enabled) return;
    return onLive(['notification.created'], () => void queryClient.invalidateQueries({ queryKey: notificationKeys.all }));
  }, [enabled, queryClient]);

  // Open lists do not poll, so a different count is what tells them to load again.
  const lastCount = useRef(count);
  useEffect(() => {
    if (lastCount.current !== undefined && count !== undefined && lastCount.current !== count) {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.lists() }, { cancelRefetch: false });
    }
    lastCount.current = count;
  }, [count, queryClient]);

  return count ?? 0;
}

export function useNotifications(page: number) {
  const paging = { page, limit: PAGE_SIZE };
  return useQuery({ queryKey: notificationKeys.list(paging), queryFn: () => notificationApi.getNotifications(paging), placeholderData: keepPreviousData, staleTime: 0 });
}

/** The short list below the bell. It loads when the bell is opened. */
export function useLatestNotifications(open: boolean) {
  return useQuery({ queryKey: notificationKeys.list(LATEST), queryFn: () => notificationApi.getNotifications(LATEST), enabled: open, staleTime: 0 });
}

const useNotificationMutation = <Variables,>(mutationFn: (variables: Variables) => Promise<unknown>) => {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn, onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationKeys.all }) });
};

export const useMarkNotificationRead = () => useNotificationMutation(notificationApi.markNotificationRead);

export const useMarkAllNotificationsRead = () => useNotificationMutation(notificationApi.markAllNotificationsRead);

export const useRemoveNotification = () => useNotificationMutation(notificationApi.removeNotification);
