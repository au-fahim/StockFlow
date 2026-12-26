import type { Metadata } from 'next';
import BranchInventoryManager from '@/components/admin/BranchInventoryManager';

export const metadata: Metadata = { title: 'Branch Inventory' };

export default function AdminInventoryPage() {
  return <BranchInventoryManager />;
}
