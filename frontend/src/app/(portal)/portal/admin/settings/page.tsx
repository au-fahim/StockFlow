'use client';

import BusinessSettingsForm from '@/components/forms/BusinessSettingsForm';
import { usePortalBusiness } from '@/components/portal/PortalAccess';
import { Badge, Card, Details, PageHeader } from '@/components/portal/ui';

export default function BusinessSettingsPage() {
  const business = usePortalBusiness();
  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader eyebrow="Admin management" title="Business settings" description="These details apply to every branch and to the online store." />
      <Card title="Details"><BusinessSettingsForm business={business} /></Card>
      <Card title="Account"><Details items={[['Status', <Badge key="status" value={business.status} />], ['Business ID', business.id]]} /></Card>
    </div>
  );
}
