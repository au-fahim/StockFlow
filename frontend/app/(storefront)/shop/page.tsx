import type { Metadata } from 'next';
import LiveCatalog from '@/components/storefront/LiveCatalog';

export const metadata: Metadata = { title: 'Shop' };

export default function ShopPage() {
  return <LiveCatalog title="Shop all products" />;
}
