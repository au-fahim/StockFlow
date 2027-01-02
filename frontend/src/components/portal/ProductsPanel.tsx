'use client';

import { useState } from 'react';
import { Search } from 'lucide-react';
import CatalogProductForm from '@/components/forms/CatalogProductForm';
import BranchAvailabilityDialog from '@/components/portal/BranchAvailabilityDialog';
import ProductImagesDialog from '@/components/portal/ProductImagesDialog';
import ProductTable from '@/components/portal/ProductTable';
import { Pager } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import { Empty, Loading } from '@/components/ui/States';
import { useBusinessCategories } from '@/hook/category.hook';
import { useDebounced } from '@/hook/debounce.hook';
import { usePaging } from '@/hook/paging.hook';
import { useCatalogProducts } from '@/hook/product.hook';
import type { Product } from '@/types/product.type';

const panel = 'rounded-2xl border bg-card shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]';

/** The product list with the form that adds or edits one. */
export default function ProductsPanel() {
  const [search, setSearch] = useState('');
  const settled = useDebounced(search.trim());
  const { page, goTo } = usePaging(settled);
  const [editing, setEditing] = useState<Product | null>(null);
  const [open, setOpen] = useState<{ dialog: 'branches' | 'images'; product: Product } | null>(null);

  const products = useCatalogProducts(settled, page);
  const categories = useBusinessCategories();
  const rows = products.data?.data;
  const meta = products.data?.meta;
  // Archiving the last product of a page leaves that page empty.
  if (meta && !products.isPlaceholderData && meta.totalPages > 0 && page > meta.totalPages) goTo(meta.totalPages);

  const latest = (product: Product) => rows?.find(({ id }) => id === product.id) ?? product;

  return (
    <div className="grid gap-5 2xl:grid-cols-[minmax(0,1fr)_360px]">
      <section className={`min-w-0 ${panel}`} aria-labelledby="product-list-title">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
          <div>
            <h2 id="product-list-title" className="font-semibold text-[var(--portal-ink)]">Products</h2>
            <p className="mt-1 text-xs text-[var(--portal-muted)]">{meta?.dataCount ?? 0} records</p>
          </div>
          <label className="relative">
            <span className="sr-only">Search products</span>
            <Search size={15} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--portal-muted)]" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search products" className="w-56 rounded-xl border bg-card py-2 pl-9 pr-3 text-sm" />
          </label>
        </div>
        {products.isPending && <Loading label="Loading products…" />}
        {!rows && products.error && <ErrorState error={products.error} onRetry={() => void products.refetch()} className="p-5 text-[var(--portal-danger)]" />}
        {rows?.length === 0 && <Empty>{settled ? `No products match “${settled}”.` : 'No products found. Create a draft to start the catalog.'}</Empty>}
        {rows && rows.length > 0 && (
          <ProductTable
            products={rows}
            onEdit={setEditing}
            onBranches={(product) => setOpen({ dialog: 'branches', product })}
            onImages={(product) => setOpen({ dialog: 'images', product })}
            onArchived={({ id }) => setEditing((current) => (current?.id === id ? null : current))}
          />
        )}
        <Pager meta={meta ?? null} onPage={goTo} />
      </section>

      <section className={`h-fit p-5 ${panel}`} aria-labelledby="product-form-title">
        <div className="mb-5">
          <h2 id="product-form-title" className="font-semibold text-[var(--portal-ink)]">{editing ? 'Edit product' : 'Add product'}</h2>
          <p className="mt-1 text-xs leading-5 text-[var(--portal-muted)]">{editing ? 'Update product details and its first variant.' : 'Create a draft with its first variant.'}</p>
        </div>
        {!categories.data && categories.error && <ErrorState error={categories.error} message="Your categories could not be loaded." onRetry={() => void categories.refetch()} className="mb-4 text-[var(--portal-danger)]" />}
        {editing
          ? <CatalogProductForm key={editing.id} product={latest(editing)} categories={categories.data} onSaved={() => setEditing(null)} onCancel={() => setEditing(null)} />
          : <CatalogProductForm key="new" product={null} categories={categories.data} />}
      </section>

      {open?.dialog === 'branches' && <BranchAvailabilityDialog product={latest(open.product)} onClose={() => setOpen(null)} />}
      {open?.dialog === 'images' && <ProductImagesDialog product={latest(open.product)} onClose={() => setOpen(null)} />}
    </div>
  );
}
