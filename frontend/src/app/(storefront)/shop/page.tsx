import type { Metadata } from 'next';
import { Suspense } from 'react';
import LiveCatalog from '@/components/storefront/LiveCatalog';
import { ProductGridLoading } from '@/components/ui/States';

export const metadata: Metadata = { title: 'Shop' };

export default function ShopPage() {
  return (
    <Suspense fallback={<ProductGridLoading className="container mx-auto px-4 py-16 sm:px-6" />}>
      <LiveCatalog />
    </Suspense>
  );
}
