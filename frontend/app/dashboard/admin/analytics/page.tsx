import type { Metadata } from 'next';
import InventoryReportsClient from '@/components/admin/InventoryReportsClient';

export const metadata: Metadata = { title: 'Inventory Reports & CSV' };

export default function AdminAnalyticsPage() {
  return <InventoryReportsClient />;
}
