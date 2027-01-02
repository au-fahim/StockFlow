'use client';

import { useState } from 'react';
import Link from 'next/link';
import { LayoutGrid, List, PackageSearch, SlidersHorizontal, X } from 'lucide-react';
import SearchForm from '@/components/layout/SearchForm';
import ErrorState from '@/components/shared/ErrorState';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Empty, ProductGridLoading } from '@/components/ui/States';
import { productSorts, useShopParams } from '@/hook/shop-params.hook';
import { useCategories, useProducts, useRetryShop } from '@/hook/storefront.hook';
import ShopFilters from './ShopFilters';
import ShopProductCard from './ShopProductCard';
import StoreName from './StoreName';

const PAGE_SIZE = 24;
const NO_FILTERS = { q: '', category: '', min: '', max: '', stock: '' };

const control = 'h-11 rounded-full border border-line bg-card px-4 text-sm font-medium';

export default function LiveCatalog() {
  const shop = useShopParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const categories = useCategories();
  const retry = useRetryShop();
  const products = useProducts({
    page: shop.page,
    limit: PAGE_SIZE,
    sort: shop.sort,
    search: shop.q || undefined,
    categorySlug: shop.category || undefined,
    minPrice: shop.min || undefined,
    maxPrice: shop.max || undefined,
    inStock: shop.stock || undefined,
  });

  const rows = products.data?.data;
  const total = products.data?.meta?.dataCount ?? 0;
  const pages = products.data?.meta?.totalPages ?? 0;
  const first = (shop.page - 1) * PAGE_SIZE + 1;
  const category = categories.data?.find((item) => item.slug === shop.category)?.name ?? '';
  const title = shop.q ? `Results for “${shop.q}”` : category || 'Shop all products';
  const range = shop.min && shop.max ? `৳${shop.min} to ৳${shop.max}` : shop.min ? `From ৳${shop.min}` : `Up to ৳${shop.max}`;
  const chips: { label: string; without: Record<string, string> }[] = [];
  if (shop.q) chips.push({ label: `Search: ${shop.q}`, without: { q: '' } });
  if (shop.category) chips.push({ label: category || shop.category, without: { category: '' } });
  if (shop.min || shop.max) chips.push({ label: range, without: { min: '', max: '' } });
  if (shop.stock) chips.push({ label: 'In stock only', without: { stock: '' } });

  return (
    <section className="container mx-auto px-4 py-10 sm:px-6 md:py-14">
      <header>
        <p className="eyebrow mb-2"><StoreName /></p>
        <h1 className="break-words font-display text-4xl md:text-5xl">{title}</h1>
        <SearchForm className="mt-5 lg:hidden" />
      </header>
      <div className="mt-8 grid gap-10 lg:grid-cols-[220px_1fr]">
        <aside aria-label="Filters" className="hidden lg:block"><ShopFilters shop={shop} /></aside>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <p role="status" className="mr-auto w-full text-sm text-muted sm:w-auto">{rows && (total ? `${first}–${first + rows.length - 1} of ${total} ${total === 1 ? 'product' : 'products'}` : 'No products found')}</p>
            <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
              <SheetTrigger className={`${control} inline-flex items-center gap-2 lg:hidden`}><SlidersHorizontal size={16} aria-hidden="true" />Filters{chips.length > 0 && ` (${chips.length})`}</SheetTrigger>
              <SheetContent side="left" className="z-[60] overflow-y-auto bg-surface p-6 text-ink">
                <SheetTitle className="font-display text-2xl">Filters</SheetTitle>
                <ShopFilters shop={shop} />
                <button type="button" onClick={() => setFiltersOpen(false)} className="btn btn-primary mt-4 w-full">Show {rows ? total : ''} products</button>
              </SheetContent>
            </Sheet>
            <label><span className="sr-only">Sort products</span>
              <select value={shop.sort} onChange={(event) => shop.changeSort(event.target.value)} className={control}>
                {productSorts.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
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
              {chips.map(({ label, without }) => <button key={label} type="button" onClick={() => shop.change(without)} aria-label={`Remove filter ${label}`} className="inline-flex min-h-9 max-w-full items-center gap-2 rounded-full bg-well px-3 text-sm"><span className="truncate">{label}</span><X size={14} aria-hidden="true" className="shrink-0" /></button>)}
              <button type="button" onClick={() => shop.change(NO_FILTERS)} className="min-h-9 px-2 text-sm font-semibold underline">Clear all</button>
            </div>
          )}
          <div className="mt-6">
            {products.isPending && <ProductGridLoading />}
            {products.isError && !rows && <ErrorState error={products.error} onRetry={retry} className="rounded-xl border border-red-200 bg-card p-5 text-red-700" />}
            {rows && rows.length > 0 && (
              <ul className={shop.view === 'list' ? 'space-y-6' : 'grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 xl:grid-cols-4'}>
                {rows.map((product) => <ShopProductCard key={product.id} product={product} list={shop.view === 'list'} />)}
              </ul>
            )}
            {rows?.length === 0 && (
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
