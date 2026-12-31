'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Search } from 'lucide-react';
import { useCart } from '@/providers/CartContext';
import { api } from '@/libs/api';
import { formatPrice } from '@/libs/site';
import SearchSelect from '@/components/ui/SearchSelect';
import { Empty, ProductGridLoading } from '@/components/ui/States';
import { PackageSearch } from 'lucide-react';

export type StoreBranch = { id: string; name: string; code: string };
export type StorefrontInfo = { id: string; name: string; slug: string; logoUrl: string | null; description: string; branches: StoreBranch[] };
export type StoreVariant = { id: string; variantName: string; attributes: unknown; price: string; availableQuantity: number };
export type StoreProduct = { id: string; name: string; slug: string; sku: string; description: string | null; category: { id: string; name: string; slug: string }; images: { id: string; url: string; sortOrder: number }[]; variants: StoreVariant[] };

export default function LiveCatalog({ title = 'Shop our products', limit, categorySlug }: { title?: string; limit?: number; categorySlug?: string }) {
  const { addToCart, cartItems } = useCart();
  const [store, setStore] = useState<StorefrontInfo | null>(null);
  const [branchId, setBranchId] = useState('');
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const activeBranchId = cartItems[0]?.branchId ?? branchId;
  useEffect(() => {
    let active = true;
    void api<StorefrontInfo>('/storefront').then(async (info) => {
      if (!active) return;
      const branch = info.branches[0]?.id ?? '';
      setStore(info); setBranchId(branch);
    }).catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : 'Could not load products.'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!store) return;
    let active = true;
    setLoading(true);
    void api<StoreProduct[]>(`/storefront/${store.slug}/products?limit=100${activeBranchId ? `&branchId=${activeBranchId}` : ''}`).then((rows) => { if (active) setProducts(rows); }).catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : 'Could not load products.'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [store, activeBranchId]);
  const visible = useMemo(() => products.filter((product) => (!categorySlug || product.category.slug === categorySlug) && `${product.name} ${product.category.name} ${product.description ?? ''}`.toLowerCase().includes(query.toLowerCase())).slice(0, limit), [products, query, limit, categorySlug]);
  return <section className="container mx-auto px-4 sm:px-6 py-12 md:py-16"><header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="eyebrow mb-2">{store?.name ?? 'Our store'}</p><h1 className="font-display text-4xl md:text-5xl">{title}</h1><p className="mt-2 max-w-2xl text-sm text-muted">{store?.description}</p>{store?.branches.length ? <label className="mt-4 inline-flex items-center gap-2 text-sm"><span className="font-medium">Availability at</span><SearchSelect value={activeBranchId} disabled={cartItems.length > 0} onChange={setBranchId} className="min-w-44 rounded-lg border border-line bg-card px-3 py-2" options={store.branches.map((branch) => ({ value: branch.id, label: branch.name }))}/></label> : null}</div><label className="relative"><span className="sr-only">Search products</span><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products" className="w-full rounded-full border border-line bg-card py-2.5 pl-9 pr-4 text-sm sm:w-64"/></label></header>
    {loading ? <ProductGridLoading /> : error ? <p role="alert" className="rounded-xl border border-red-200 bg-card p-5 text-sm text-red-700">{error}</p> : visible.length ? <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">{visible.map((product) => { const variant = product.variants[0]; const image = product.images[0]?.url; return <article key={product.id} className="flex flex-col"><Link href={`/product/${product.slug}?branch=${activeBranchId}`} className="relative mb-3 block aspect-[3/2] overflow-hidden rounded-2xl bg-well">{image ? <Image src={image} alt={product.name} fill unoptimized sizes="(max-width: 640px) 50vw, 25vw" className="object-contain p-3"/> : <span className="absolute inset-0 grid place-items-center text-sm text-muted">Image coming soon</span>}</Link><p className="text-xs text-muted">{product.category.name}</p><Link href={`/product/${product.slug}?branch=${activeBranchId}`} className="mt-1 font-medium hover:underline">{product.name}</Link>{variant ? <p className="mt-2 text-sm font-semibold">{formatPrice(Number(variant.price))}</p> : <p className="mt-2 text-sm text-muted">Unavailable</p>}<button type="button" disabled={!variant || variant.availableQuantity < 1 || !activeBranchId} onClick={() => variant && addToCart({ productId: product.id, variantId: variant.id, branchId: activeBranchId, slug: product.slug, name: product.name, price: Number(variant.price), img: image ?? '', size: variant.variantName }, { openCart: true })} className="btn btn-outline mt-3 h-10 text-sm disabled:cursor-not-allowed disabled:opacity-50">{variant?.availableQuantity ? 'Add to bag' : 'Out of stock'}</button></article>; })}</div> : <Empty icon={PackageSearch} className="rounded-2xl bg-well">{query ? `Nothing matches “${query}”. Try a shorter or different word.` : 'No published products are available at this branch yet.'}</Empty>}</section>;
}
