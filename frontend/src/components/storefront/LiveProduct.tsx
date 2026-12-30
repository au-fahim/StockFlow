'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useCart } from '@/providers/CartContext';
import { api, ApiError } from '@/libs/api';
import { formatPrice } from '@/libs/site';
import WishlistButton from './WishlistButton';
import type { StoreBranch, StoreProduct } from './LiveCatalog';
import SearchSelect from '@/components/ui/SearchSelect';

export default function LiveProduct({ slug }: { slug: string }) {
  const { addToCart, cartItems } = useCart();
  const [product, setProduct] = useState<StoreProduct | null>(null);
  const [branch, setBranch] = useState<StoreBranch | null>(null);
  const [variantId, setVariantId] = useState('');
  const [error, setError] = useState('');
  const cartBranchId = cartItems[0]?.branchId;
  useEffect(() => {
    let active = true;
    void api<{ slug: string; branches: StoreBranch[] }>('/storefront').then(async (store) => {
      if (!store.branches.length) throw new Error('No active store branch is available.');
      // The bag holds one branch only, so it decides; otherwise start with the branch chosen in the shop and try the rest.
      const bagBranch = store.branches.find((item) => item.id === cartBranchId);
      const chosen = new URLSearchParams(window.location.search).get('branch');
      const candidates = bagBranch ? [bagBranch] : [...store.branches].sort((left, right) => Number(right.id === chosen) - Number(left.id === chosen));
      let selectedBranch = candidates[0];
      let item: StoreProduct | null = null;
      for (const candidate of candidates) {
        item = await api<StoreProduct>(`/storefront/${store.slug}/products/${slug}?branchId=${candidate.id}`).catch((reason: unknown) => {
          if (reason instanceof ApiError && reason.status === 404) return null;
          throw reason;
        });
        if (item) {
          selectedBranch = candidate;
          break;
        }
      }
      if (!active) return;
      if (!item) throw new Error(bagBranch ? `This product is not sold at ${bagBranch.name}, the branch of the items in your bag.` : 'This product is not available at any branch.');
      setError(''); setBranch(selectedBranch); setProduct(item); setVariantId(item.variants[0]?.id ?? '');
      let previous: string[] = [];
      try { previous = JSON.parse(localStorage.getItem('stockflow-last-viewed') ?? '[]') as string[]; } catch { previous = []; }
      localStorage.setItem('stockflow-last-viewed', JSON.stringify([item.id, ...previous.filter((id) => id !== item.id)].slice(0, 12)));
    }).catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : 'Could not load this product.'); });
    return () => { active = false; };
  }, [slug, cartBranchId]);
  if (error) return <main className="container mx-auto max-w-4xl px-4 py-20 text-center"><h1 className="font-display text-3xl">Product unavailable</h1><p role="alert" className="mt-3 text-sm text-muted">{error}</p><Link href="/shop" className="btn btn-primary mt-6">Back to shop</Link></main>;
  if (!product || !branch) return <main className="container mx-auto px-4 py-24 text-center text-muted">Loading product…</main>;
  const variant = product.variants.find((item) => item.id === variantId);
  const image = product.images[0]?.url;
  return <main className="container mx-auto grid max-w-6xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-2"><div className="relative aspect-[4/5] overflow-hidden rounded-3xl bg-well">{image ? <Image src={image} alt={product.name} fill unoptimized sizes="(max-width: 1024px) 100vw, 50vw" className="object-contain p-6"/> : <span className="absolute inset-0 grid place-items-center text-muted">No image yet</span>}</div><section className="lg:py-8"><Link href={`/shop?category=${product.category.slug}`} className="eyebrow">{product.category.name}</Link><h1 className="mt-3 font-display text-4xl md:text-5xl">{product.name}</h1><p className="mt-4 text-2xl font-semibold">{variant ? formatPrice(Number(variant.price)) : 'Unavailable'}</p><p className="mt-5 whitespace-pre-wrap text-muted">{product.description}</p>{product.variants.length > 0 && <label className="mt-8 block text-sm font-semibold">Variant<SearchSelect value={variantId} onChange={setVariantId} className="mt-2 w-full rounded-xl border border-line bg-card p-3 font-normal" options={product.variants.map((item) => ({ value: item.id, label: `${item.variantName} · ${item.availableQuantity} available` }))}/></label>}<button type="button" disabled={!variant || variant.availableQuantity < 1} onClick={() => variant && addToCart({ productId: product.id, variantId: variant.id, branchId: branch.id, slug: product.slug, name: product.name, price: Number(variant.price), img: image ?? '', size: variant.variantName })} className="btn btn-primary mt-6 h-14 w-full disabled:opacity-50">{variant?.availableQuantity ? 'Add to bag' : 'Out of stock'}</button>{variant && <WishlistButton variantId={variant.id} />}<p className="mt-3 text-xs text-muted">Available at {branch.name}. Checkout requires a customer account.</p></section></main>;
}
