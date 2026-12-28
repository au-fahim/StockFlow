import Link from 'next/link';
import LiveCatalog from '@/components/storefront/LiveCatalog';

export default function StorefrontHomePage() {
  return <><section className="bg-well px-4 py-16 text-center sm:py-24"><p className="eyebrow mb-3">Welcome to our store</p><h1 className="font-display text-4xl md:text-6xl">Shop what&apos;s in stock</h1><p className="mx-auto mt-4 max-w-xl text-muted">Browse products currently published and available from our store branches.</p><Link href="/shop" className="btn btn-primary mt-7">Explore products</Link></section><LiveCatalog title="Available now" limit={8}/></>;
}
