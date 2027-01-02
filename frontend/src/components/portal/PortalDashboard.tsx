'use client';

import BranchOverview from '@/components/portal/BranchOverview';
import BusinessOverview from '@/components/portal/BusinessOverview';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import StaffHome from '@/components/portal/StaffHome';

export default function PortalDashboard() {
  const { membership } = usePortalAccess();
  if (!membership) return null;
  if (membership.role === 'STAFF') return <StaffHome />;
  return membership.role === 'ADMIN' ? <BusinessOverview /> : <BranchOverview />;
}
