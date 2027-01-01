'use client';

import { useState, type FormEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { LayoutGrid, List, PackageSearch, SlidersHorizontal, X } from 'lucide-react';
import { useRemote } from '@/hook/useRemote';
import { formatPrice } from '@/libs/site';
import { useCart } from '@/providers/CartContext';
import SearchForm from '@/components/layout/SearchForm';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Empty, ProductGridLoading } from '@/components/ui/States';

export type StoreBranch = { id: string; name: string; code: string };
export type StorefrontInfo = { id: string; name: string; slug: string; logoUrl: string | null; description: string; branches: StoreBranch[] };
export type StoreVariant = { id: string; variantName: string; attributes: unknown; price: string; availableQuantity: number };
export type StoreProduct = { id: string; name: string; slug: string; sku: string; description: string | null; category: { id: string; name: string; slug: string }; images: { id: string; url: string; sortOrder: number }[]; variants: StoreVariant[] };
type Category = { id: string; name: string; slug: string };

const PAGE_SIZE = 24;
const DEFAULT_SORT = 'newest';
const SORTS = [
  ['newest', 'Newest first'],
  ['price', 'Price: low to high'],
  ['price-desc', 'Price: high to low'],
  ['name', 'Name: A to Z'],
  ['name-desc', 'Name: Z to A'],
] as const;
const FILTERS = ['q', 'category', 'min', 'max', 'stock'];

const amount = (value: string | null) => (value && /^\d{1,8}(\.\d{1,2})?$/.test(value) ? value : '');
const control = 'h-11 rounded-full border border-line bg-card px-4 text-sm font-medium';

/** The choices live in the address, so a search can be shared and the Back button works. */
function useShopParams() {
  const router = useRouter();
  const params = useSearchParams();
  const sort = SORTS.find(([value]) => value === params.get('sort'))?.[0] ?? DEFAULT_SORT;
  const href = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    next.delete('page');
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    return next.size ? `/shop?${next}` : '/shop';
  };
  return {
    q: params.get('q')?.trim().slice(0, 100) ?? '',
    category: params.get('category') ?? '',
    min: amount(params.get('min')),
    max: amount(params.get('max')),
    stock: params.get('stock') === '1',
    page: Math.max(1, Math.trunc(Number(params.get('page'))) || 1),
    view: params.get('view') === 'list' ? 'list' : 'grid',
    sort,
    href,
    change: (changes: Record<string, string>) => router.push(href(changes), { scroll: false }),
  };
}
type ShopParams = ReturnType<typeof useShopParams>;

function Filters({ shop, categories }: { shop: ShopParams; categories: Category[] }) {
  const savePrice = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    let [min, max] = [amount(String(form.get('min'))), amount(String(form.get('max')))];
    if (min && max && Number(min) > Number(max)) [min, max] = [max, min];
    shop.change({ min, max });
  };
  const price = 'mt-1 h-11 w-full rounded-xl border border-line bg-card px-3 text-sm font-normal text-ink';
  return (
    <div className="space-y-8">
      <fieldset>
        <legend className="mb-2 font-semibold">Category</legend>
        {[{ id: 'all', name: 'All categories', slug: '' }, ...categories].map((item) => (
          <label key={item.id} className="flex min-h-10 cursor-pointer items-center gap-3 text-sm has-checked:font-semibold">
            <input type="radio" name="category" checked={shop.category === item.slug} onChange={() => shop.change({ category: item.slug })} />
            {item.name}
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend className="mb-2 font-semibold">Availability</legend>
        <label className="flex min-h-10 cursor-pointer items-center gap-3 text-sm">
          <input type="checkbox" checked={shop.stock} onChange={(event) => shop.change({ stock: event.target.checked ? '1' : '' })} />
          In stock only
        </label>
      </fieldset>
      <form key={`${shop.min}-${shop.max}`} onSubmit={savePrice}>
        <fieldset>
          <legend className="mb-2 font-semibold">Price (৳)</legend>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs text-muted">From<input name="min" type="number" inputMode="numeric" min={0} max={99999999} step="any" defaultValue={shop.min} className={price} /></label>
            <label className="text-xs text-muted">To<input name="max" type="number" inputMode="numeric" min={0} max={99999999} step="any" defaultValue={shop.max} className={price} /></label>
          </div>
          <button type="submit" className="btn btn-outline mt-3 h-10 w-full text-sm">Apply price</button>
        </fieldset>
      </form>
    </div>
  );
}

function ProductCard({ product, list }: { product: StoreProduct; list: boolean }) {
  const { addToCart } = useCart();
  const image = product.images[0]?.url;
  const href = `/product/${product.slug}`;
  const inStock = product.variants.filter((item) => item.availableQuantity > 0);
  const only = product.variants.length === 1 ? inStock[0] : undefined;
  const prices = (inStock.length ? inStock : product.variants).map((item) => Number(item.price));
  const lowest = Math.min(...prices);
  const button = 'btn btn-outline mt-3 h-10 text-sm';
  return (
    <li className={list ? 'flex gap-4 border-b border-line pb-6 sm:gap-6' : 'flex flex-col'}>
      <Link href={href} tabIndex={-1} aria-hidden="true" className={`relative block aspect-[3/2] shrink-0 overflow-hidden rounded-2xl bg-well ${list ? 'w-32 self-start sm:w-56' : 'mb-3'}`}>
        {image ? <Image src={image} alt="" fill unoptimized sizes="(max-width: 640px) 50vw, 25vw" className="object-contain p-3" /> : <span className="absolute inset-0 grid place-items-center text-sm text-muted">No image yet</span>}
        {!inStock.length && <span className="absolute left-2 top-2 rounded-full bg-solid px-2.5 py-1 text-xs font-medium text-white">Out of stock</span>}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="text-xs text-muted">{product.category.name}</p>
        <Link href={href} className="mt-1 font-medium hover:underline">{product.name}</Link>
        {list && product.description && <p className="mt-2 line-clamp-2 text-sm text-muted">{product.description}</p>}
        <p className="mb-auto mt-2 text-sm font-semibold">{Math.max(...prices) > lowest && <span className="font-normal text-muted">From </span>}{formatPrice(lowest)}</p>
        {only
          ? <button type="button" onClick={() => addToCart({ productId: product.id, variantId: only.id, slug: product.slug, name: product.name, price: Number(only.price), img: image ?? '', size: only.variantName }, { openCart: true })} className={`${button} ${list ? 'self-start' : ''}`}>Add to bag</button>
          : <Link href={href} className={`${button} ${list ? 'self-start' : ''}`}>{inStock.length ? 'Choose options' : 'View product'}</Link>}
      </div>
    </li>
  );
}

export default function LiveCatalog() {
  const shop = useShopParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const store = useRemote<StorefrontInfo>('/storefront');
  const slug = store.data?.slug;
  const categories = useRemote<Category[]>(slug ? `/storefront/${slug}/categories` : null);
  const query = new URLSearchParams({
    page: String(shop.page),
    limit: String(PAGE_SIZE),
    sort: shop.sort,
    ...(shop.q ? { search: shop.q } : {}),
    ...(shop.category ? { categorySlug: shop.category } : {}),
    ...(shop.min ? { minPrice: shop.min } : {}),
    ...(shop.max ? { maxPrice: shop.max } : {}),
    ...(shop.stock ? { inStock: 'true' } : {}),
  });
  const products = useRemote<StoreProduct[]>(slug ? `/storefront/${slug}/products?${query}` : null);

  const error = store.error || products.error;
  const category = categories.data?.find((item) => item.slug === shop.category)?.name ?? '';
  const title = shop.q ? `Results for “${shop.q}”` : category || 'Shop all products';
  const total = products.meta?.dataCount ?? 0;
  const pages = products.meta?.totalPages ?? 0;
  const first = (shop.page - 1) * PAGE_SIZE + 1;
  const range = shop.min && shop.max ? `৳${shop.min} to ৳${shop.max}` : shop.min ? `From ৳${shop.min}` : `Up to ৳${shop.max}`;
  const chips: [string, Record<string, string>][] = [
    ...(shop.q ? [[`Search: ${shop.q}`, { q: '' }] as [string, Record<string, string>]] : []),
    ...(shop.category ? [[category || shop.category, { category: '' }] as [string, Record<string, string>]] : []),
    ...(shop.min || shop.max ? [[range, { min: '', max: '' }] as [string, Record<string, string>]] : []),
    ...(shop.stock ? [['In stock only', { stock: '' }] as [string, Record<string, string>]] : []),
  ];
  const clear = Object.fromEntries(FILTERS.map((name) => [name, '']));
  const filters = <Filters shop={shop} categories={categories.data ?? []} />;

  return (
    <section className="container mx-auto px-4 py-10 sm:px-6 md:py-14">
      <header>
        <p className="eyebrow mb-2">{store.data?.name ?? 'Our store'}</p>
        <h1 className="break-words font-display text-4xl md:text-5xl">{title}</h1>
        <SearchForm className="mt-5 lg:hidden" />
      </header>
      <div className="mt-8 grid gap-10 lg:grid-cols-[220px_1fr]">
        <aside aria-label="Filters" className="hidden lg:block">{filters}</aside>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <p role="status" className="mr-auto w-full text-sm text-muted sm:w-auto">{products.data && (total ? `${first}–${first + products.data.length - 1} of ${total} ${total === 1 ? 'product' : 'products'}` : 'No products found')}</p>
            <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
              <SheetTrigger className={`${control} inline-flex items-center gap-2 lg:hidden`}><SlidersHorizontal size={16} aria-hidden="true" />Filters{chips.length > 0 && ` (${chips.length})`}</SheetTrigger>
              <SheetContent side="left" className="z-[60] overflow-y-auto bg-surface p-6 text-ink">
                <SheetTitle className="font-display text-2xl">Filters</SheetTitle>
                {filters}
                <button type="button" onClick={() => setFiltersOpen(false)} className="btn btn-primary mt-4 w-full">Show {products.data ? total : ''} products</button>
              </SheetContent>
            </Sheet>
            <label><span className="sr-only">Sort products</span>
              <select value={shop.sort} onChange={(event) => shop.change({ sort: event.target.value === DEFAULT_SORT ? '' : event.target.value })} className={control}>
                {SORTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <div role="group" aria-label="View" className="flex rounded-full border border-line bg-card p-0.5">
              {([['grid', 'Grid view', LayoutGrid], ['list', 'List view', List]] as const).map(([view, label, Icon]) => (
                <button key={view} type="button" aria-label={label} title={label} aria-pressed={shop.view === view} onClick={() => shop.change({ view: view === 'list' ? 'list' : '', ...(shop.page > 1 ? { page: String(shop.page) } : {}) })} className="grid size-10 place-items-center rounded-full text-muted aria-pressed:bg-ink aria-pressed:text-surface"><Icon size={17} aria-hidden="true" /></button>
              ))}
            </div>
          </div>
          {chips.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {chips.map(([label, change]) => <button key={label} type="button" onClick={() => shop.change(change)} aria-label={`Remove filter ${label}`} className="inline-flex min-h-9 max-w-full items-center gap-2 rounded-full bg-well px-3 text-sm"><span className="truncate">{label}</span><X size={14} aria-hidden="true" className="shrink-0" /></button>)}
              <button type="button" onClick={() => shop.change(clear)} className="min-h-9 px-2 text-sm font-semibold underline">Clear all</button>
            </div>
          )}
          <div className="mt-6">
            {error ? (
              <p role="alert" className="rounded-xl border border-red-200 bg-card p-5 text-sm text-red-700">{error}<button type="button" onClick={store.error ? store.reload : products.reload} className="ml-3 font-semibold underline">Try again</button></p>
            ) : !products.data ? <ProductGridLoading /> : products.data.length ? (
              <ul className={shop.view === 'list' ? 'space-y-6' : 'grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 xl:grid-cols-4'}>
                {products.data.map((product) => <ProductCard key={product.id} product={product} list={shop.view === 'list'} />)}
              </ul>
            ) : (
              <Empty icon={PackageSearch} className="rounded-2xl bg-well">{total > 0 || shop.page > 1 ? <>This page is empty. <Link href={shop.href({})} className="font-semibold underline">Go to the first page</Link></> : chips.length ? 'Nothing matches your choices. Remove a filter or try another word.' : 'No products are for sale yet.'}</Empty>
            )}
          </div>
          {pages > 1 && (
            <nav aria-label="Pages" className="mt-12 flex items-center justify-center gap-4 text-sm">
              {shop.page > 1 && <Link href={shop.href({ page: shop.page > 2 ? String(shop.page - 1) : '' })} className="btn btn-outline">Previous</Link>}
              <span className="text-muted">Page {shop.page} of {pages}</span>
              {shop.page < pages && <Link href={shop.href({ page: String(shop.page + 1) })} className="btn btn-outline">Next</Link>}
            </nav>
          )}
        </div>
      </div>
    </section>
  );
}
