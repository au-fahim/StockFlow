import type { Metadata } from 'next';
import OrderHistory from '@/components/account/OrderHistory';

export const metadata: Metadata = { title: "My Orders" };

export default function OrdersPage() {
  return (
    <div>
      <h1 className="font-display text-4xl mb-8">My Orders</h1>
      <OrderHistory />
    </div>
  );
}
