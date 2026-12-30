import type { Metadata } from 'next';
import LiveCatalog from '@/components/storefront/LiveCatalog';

export const metadata: Metadata = { title: 'Shop' };

export default async function ShopPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const { category } = await searchParams;
  return <LiveCatalog title="Shop all products" categorySlug={category} />;
}
