'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import * as notificationApi from '@/api/notification.api';
import { onLive } from '@/libs/live';
import { notificationKeys } from '@/libs/query-keys';

const POLL_MS = 30_000;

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

/** One page of 20. The API returns no page count, so callers page until a page is short. */
export function useNotifications(page: number, enabled = true) {
  return useQuery({ queryKey: notificationKeys.list(page), queryFn: () => notificationApi.getNotifications(page), enabled, staleTime: 0 });
}

const useNotificationMutation = <Variables,>(mutationFn: (variables: Variables) => Promise<unknown>) => {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn, onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationKeys.all }) });
};

export const useMarkNotificationRead = () => useNotificationMutation(notificationApi.markNotificationRead);

export const useMarkAllNotificationsRead = () => useNotificationMutation(notificationApi.markAllNotificationsRead);

export const useRemoveNotification = () => useNotificationMutation(notificationApi.removeNotification);
