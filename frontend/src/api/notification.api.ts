import { api, apiPage, type Paging } from '@/libs/api';
import type { AppNotification } from '@/types/notification.type';
import { toQuery } from '@/utils/query';

/** Newest first. */
export const getNotifications = (paging: Paging) => apiPage<AppNotification[]>(`/notifications?${toQuery(paging)}`);

export const getUnreadCount = () => api<{ count: number }>('/notifications/unread-count');

export const markNotificationRead = (notificationId: string) => api(`/notifications/${notificationId}/read`, 'PATCH');

export const markAllNotificationsRead = () => api('/notifications/read-all', 'POST');

export const removeNotification = (notificationId: string) => api(`/notifications/${notificationId}`, 'DELETE');
