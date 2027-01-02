import OrderQueue from '@/components/portal/OrderQueue';
import { PageHeader } from '@/components/portal/ui';

export default function OrdersPage() {
  return (
    <div className="mx-auto w-full max-w-[1440px]">
      <PageHeader eyebrow="Branch operations" title="Orders" description="Review orders and move them through the backend-approved fulfillment steps." />
      <OrderQueue />
    </div>
  );
}
