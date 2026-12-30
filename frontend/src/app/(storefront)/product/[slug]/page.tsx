import type { Metadata } from 'next';
import LiveProduct from '@/components/storefront/LiveProduct';

export const metadata: Metadata = { title: 'Product' };

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <LiveProduct slug={slug} />;
}
