'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useCart } from '@/providers/CartContext';
import { api } from '@/libs/api';
import { formatPrice } from '@/libs/site';
import SearchSelect from '@/components/ui/SearchSelect';
import { ProductLoading } from '@/components/ui/States';
import type { StoreProduct } from './LiveCatalog';
import ProductReviews from './ProductReviews';
import ReturnWindow from './ReturnWindow';
import SimilarProducts from './SimilarProducts';
import WishlistButton from './WishlistButton';

type BranchStock = { id: string; name: string; address: string | null; variants: { variantId: string; price: string; availableQuantity: number }[] };
type ProductDetail = StoreProduct & { branches: BranchStock[] };

const stockOf = (branch: BranchStock | undefined, variantId: string) => branch?.variants.find((item) => item.variantId === variantId);
const quantityAt = (branch: BranchStock | undefined, variantId: string) => stockOf(branch, variantId)?.availableQuantity ?? 0;

/** Starts at a branch that has stock: the one in the link when it can, otherwise the first that does. */
const startingChoice = (product: ProductDetail) => {
  const linked = new URLSearchParams(window.location.search).get('branch');
  const branches = [...product.branches].sort((left, right) => Number(right.id === linked) - Number(left.id === linked));
  for (const branch of branches) {
    const variant = product.variants.find((item) => quantityAt(branch, item.id) > 0);
    if (variant) return { branchId: branch.id, variantId: variant.id };
  }
  return { branchId: branches[0]?.id ?? '', variantId: product.variants[0]?.id ?? '' };
};

const attributeRows = (attributes: unknown) =>
  Object.entries(attributes && typeof attributes === 'object' && !Array.isArray(attributes) ? attributes : {})
    .filter((entry): entry is [string, string | number] => ['string', 'number'].includes(typeof entry[1]) && entry[1] !== '')
    .map(([name, value]): [string, string] => [name.replaceAll('_', ' ').replace(/^./, (first) => first.toUpperCase()), String(value)]);

export default function LiveProduct({ slug }: { slug: string }) {
  const { addToCart } = useCart();
  const [loaded, setLoaded] = useState<{ storeSlug: string; product: ProductDetail } | null>(null);
  const [branchId, setBranchId] = useState('');
  const [variantId, setVariantId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api<{ slug: string }>('/storefront')
      .then(async (store) => ({ storeSlug: store.slug, product: await api<ProductDetail>(`/storefront/${store.slug}/products/${slug}`) }))
      .then((result) => {
        if (!active) return;
        const { product } = result;
        if (!product.branches.length) throw new Error('This product is not available at any branch.');
        const start = startingChoice(product);
        setError('');
        setBranchId(start.branchId);
        setVariantId(start.variantId);
        setLoaded(result);
        let previous: string[] = [];
        try { previous = JSON.parse(localStorage.getItem('stockflow-last-viewed') ?? '[]') as string[]; } catch { previous = []; }
        localStorage.setItem('stockflow-last-viewed', JSON.stringify([product.id, ...previous.filter((id) => id !== product.id)].slice(0, 12)));
      })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : 'Could not load this product.'); });
    return () => { active = false; };
  }, [slug]);

  if (error) return <div className="container mx-auto max-w-4xl px-4 py-20 text-center"><h1 className="font-display text-3xl">Product unavailable</h1><p role="alert" className="mt-3 text-sm text-muted">{error}</p><Link href="/shop" className="btn btn-primary mt-6">Back to shop</Link></div>;
  if (!loaded) return <ProductLoading />;

  const { storeSlug, product } = loaded;
  const variant = product.variants.find((item) => item.id === variantId);
  const branch = product.branches.find((item) => item.id === branchId);
  const quantity = quantityAt(branch, variantId);
  const price = Number(stockOf(branch, variantId)?.price ?? variant?.price);
  const elsewhere = product.branches.some((item) => quantityAt(item, variantId) > 0);
  const image = product.images[0]?.url;
  const branches = [...product.branches].sort((left, right) => Number(quantityAt(right, variantId) > 0) - Number(quantityAt(left, variantId) > 0));
  const details: [string, string][] = [
    ['Category', product.category.name],
    ['Product code', product.sku],
    ...(variant ? [['Variant', variant.variantName] as [string, string]] : []),
    ...attributeRows(variant?.attributes),
  ];

  return (
    <div className="container mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="grid gap-10 lg:grid-cols-2">
        <div className="relative aspect-[4/5] overflow-hidden rounded-3xl bg-well">{image ? <Image src={image} alt={product.name} fill unoptimized sizes="(max-width: 1024px) 100vw, 50vw" className="object-contain p-6" /> : <span className="absolute inset-0 grid place-items-center text-muted">No image yet</span>}</div>
        <section className="lg:py-8">
          <Link href={`/shop?category=${product.category.slug}`} className="eyebrow">{product.category.name}</Link>
          <h1 className="mt-3 font-display text-4xl md:text-5xl">{product.name}</h1>
          <p className="mt-4 text-2xl font-semibold">{variant ? formatPrice(price) : 'Unavailable'}</p>
          <label className="mt-8 block text-sm font-semibold">Variant
            <SearchSelect value={variantId} onChange={setVariantId} className="mt-2 w-full rounded-xl border border-line bg-card p-3 font-normal" options={product.variants.map((item) => ({ value: item.id, label: item.variantName }))} />
          </label>
          <label className="mt-5 block text-sm font-semibold">Branch
            <SearchSelect value={branchId} onChange={setBranchId} className="mt-2 w-full rounded-xl border border-line bg-card p-3 font-normal" options={branches.map((item) => ({ value: item.id, label: `${item.name} · ${quantityAt(item, variantId) ? `${quantityAt(item, variantId)} available` : 'Out of stock'}` }))} />
          </label>
          {branch?.address && <p className="mt-2 text-xs text-muted">{branch.address}</p>}
          {!quantity && elsewhere && <p role="status" className="mt-3 text-sm text-red-700">Product out of stock from this branch, please try another branch.</p>}
          <button type="button" disabled={!variant || !branch || !quantity} onClick={() => variant && branch && addToCart({ productId: product.id, variantId: variant.id, branchId: branch.id, slug: product.slug, name: product.name, price, img: image ?? '', size: variant.variantName })} className="btn btn-primary mt-6 h-14 w-full disabled:opacity-50">{quantity ? 'Add to bag' : 'Out of stock'}</button>
          {variant && <WishlistButton variantId={variant.id} />}
          <p className="mt-3 text-xs text-muted">For delivery, we choose the branch for you. For pickup, you choose it at checkout. Checkout requires a customer account.</p>
        </section>
      </div>

      <div className="mt-16 space-y-16 border-t border-line pt-12">
        <div className="grid gap-12 lg:grid-cols-2">
          <section aria-labelledby="details-title">
            <h2 id="details-title" className="font-display text-3xl">Product details</h2>
            {product.description && <p className="mt-4 whitespace-pre-wrap text-sm text-muted">{product.description}</p>}
            <dl className="mt-5 divide-y divide-line border-y border-line text-sm">
              {details.map(([name, value]) => <div key={name} className="flex justify-between gap-6 py-3"><dt className="text-muted">{name}</dt><dd className="break-words text-right font-medium">{value}</dd></div>)}
            </dl>
          </section>
          <section aria-labelledby="refund-title">
            <h2 id="refund-title" className="font-display text-3xl">Refund policy</h2>
            <ul className="mt-4 list-disc space-y-3 pl-5 text-sm text-muted">
              <li>Return unworn items with their tags attached <ReturnWindow sentence />.</li>
              <li>Request a return from your order in <Link href="/dashboard/user/orders" className="underline">My orders</Link>. The branch checks the item before approving it.</li>
              <li>Refunds go to your original payment method within 5–7 business days after we receive the item.</li>
              <li>Items marked final sale cannot be returned.</li>
            </ul>
            <Link href="/returns" className="mt-4 inline-block text-sm font-semibold underline">Read the full policy</Link>
          </section>
        </div>
        <ProductReviews key={product.id} storeSlug={storeSlug} productSlug={product.slug} productId={product.id} />
        <SimilarProducts storeSlug={storeSlug} product={product} />
      </div>
    </div>
  );
}
