import { api } from '@/libs/api';
import type { AppNotification } from '@/types/notification.type';

export const getNotifications = (page: number) => api<AppNotification[]>(`/notifications?page=${page}`);

export const getUnreadCount = () => api<{ count: number }>('/notifications/unread-count');

export const markNotificationRead = (notificationId: string) => api(`/notifications/${notificationId}/read`, 'PATCH');

export const markAllNotificationsRead = () => api('/notifications/read-all', 'POST');

export const removeNotification = (notificationId: string) => api(`/notifications/${notificationId}`, 'DELETE');
