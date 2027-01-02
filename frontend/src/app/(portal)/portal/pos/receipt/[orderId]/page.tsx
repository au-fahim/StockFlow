'use client';

import { useParams } from 'next/navigation';
import Receipt from '@/components/portal/Receipt';
import { PageHeader } from '@/components/portal/ui';

export default function ReceiptPage() {
  const { orderId } = useParams<{ orderId: string }>();
  return <Receipt orderId={orderId} header={(buttons) => <PageHeader eyebrow="Point of sale" title="Receipt" back={{ href: '/portal/pos', label: 'Back to point of sale' }}>{buttons}</PageHeader>} />;
}
