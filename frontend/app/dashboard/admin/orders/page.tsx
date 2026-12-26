import type { Metadata } from 'next';
import BranchOrderQueue from '@/components/admin/BranchOrderQueue';

export const metadata: Metadata = { title: 'Branch Order Queue' };

export default function AdminOrdersPage() {
  return <BranchOrderQueue />;
}
