'use client';

import { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import BarcodeForm from '@/components/forms/BarcodeForm';
import { Pager } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import { Empty, Loading } from '@/components/ui/States';
import { useDebounced } from '@/hook/debounce.hook';
import { useExistingPage, usePaging } from '@/hook/paging.hook';
import { usePosProducts } from '@/hook/pos.hook';
import type { PosProduct } from '@/types/pos.type';
import { amount } from '@/utils/amount';

interface PosProductsProps {
  branchId: string;
  /** True while a sale is being completed. */
  locked: boolean;
  onAdd: (product: PosProduct) => void;
}

export default function PosProducts({ branchId, locked, onAdd }: PosProductsProps) {
  const [typed, setTyped] = useState('');
  const search = useDebounced(typed.trim());
  const paging = usePaging(search);
  const products = usePosProducts(branchId, search, paging.page);
  useExistingPage(products, paging);
  const rows = products.data?.data;

  return (
    <section className="min-w-0 rounded-2xl border bg-card shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4 sm:px-6">
        <div>
          <h2 className="font-semibold text-[var(--portal-ink)]">Available products</h2>
          <p className="mt-1 text-xs text-[var(--portal-muted)]">Products available for sale at this branch.</p>
        </div>
        <label className="relative">
          <span className="sr-only">Search products</span>
          <Search size={15} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--portal-muted)]" />
          <input value={typed} maxLength={100} onChange={(event) => setTyped(event.target.value)} placeholder="Search products" className="w-52 rounded-xl border py-2 pl-9 pr-3 text-sm" />
        </label>
      </div>
      <BarcodeForm branchId={branchId} onFound={onAdd} />
      {products.isPending && <Loading label="Loading products…" />}
      {!rows && products.error && <ErrorState error={products.error} onRetry={() => void products.refetch()} className="p-5 text-[var(--portal-danger)]" />}
      {rows?.length === 0 && <Empty>{search ? 'No products match your search.' : 'No products are currently available for POS at this branch.'}</Empty>}
      {rows && rows.length > 0 && (
        <div className="grid gap-3 p-4 sm:grid-cols-2 2xl:grid-cols-3">
          {rows.map((product) => (
            <article key={product.variantId} className="rounded-xl border p-4">
              <div className="flex justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-[var(--portal-ink)]">{product.productName}</h3>
                  <p className="mt-1 text-xs text-[var(--portal-muted)]">{product.variantName} · {product.sku}</p>
                </div>
                <p className="text-sm font-semibold text-[var(--portal-ink)]">{amount(product.price)}</p>
              </div>
              <div className="mt-4 flex items-center justify-between">
                <span className={`text-xs ${product.quantityAvailable ? 'text-[var(--portal-muted)]' : 'font-semibold text-red-700'}`}>{product.quantityAvailable} available</span>
                <button type="button" aria-label={`Add ${product.productName}, ${product.variantName}`} disabled={locked || !product.quantityAvailable} onClick={() => onAdd(product)} className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-semibold text-[var(--portal-ink)] hover:bg-[var(--portal-green-soft)] disabled:cursor-not-allowed disabled:opacity-50"><Plus size={14} aria-hidden="true" />Add</button>
              </div>
            </article>
          ))}
        </div>
      )}
      <Pager meta={products.data?.meta ?? null} onPage={paging.goTo} />
    </section>
  );
}
