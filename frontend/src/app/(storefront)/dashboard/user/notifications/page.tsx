import type { Metadata } from 'next';
import NotificationList from '@/components/account/NotificationList';

export const metadata: Metadata = { title: 'Notifications' };

export default function NotificationsPage() {
  return (
    <div>
      <h1 className="mb-8 font-display text-4xl">Notifications</h1>
      <NotificationList />
    </div>
  );
}
