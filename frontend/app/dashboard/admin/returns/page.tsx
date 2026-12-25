import type { Metadata } from 'next';
import ReturnDesk from '@/components/account/ReturnDesk';

export const metadata: Metadata = { title: 'Returns & Refunds' };

export default function AdminReturnsPage() {
  return (
    <div>
      <h1 className="font-display text-4xl mb-8">Returns &amp; Refunds</h1>
      <ReturnDesk />
    </div>
  );
}
