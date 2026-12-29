import type { Metadata } from 'next';
import TeamBranchesManager from '@/components/admin/TeamBranchesManager';

export const metadata: Metadata = { title: 'Branches & Team' };

export default function AdminUsersPage() {
  return <TeamBranchesManager />;
}
