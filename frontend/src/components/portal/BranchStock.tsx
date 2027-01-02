'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import StockAdjustmentForm from '@/components/forms/StockAdjustmentForm';
import { Modal, Pager } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import { Empty, Loading } from '@/components/ui/States';
import { useBranchStock, useReloadStock } from '@/hook/inventory.hook';
import { usePaging } from '@/hook/paging.hook';
import { useAllProducts } from '@/hook/product.hook';
import type { Branch } from '@/types/business.type';
import type { InventoryRecord } from '@/types/inventory.type';
import type { Product } from '@/types/product.type';
import { pageOf } from '@/utils/pages';

const PAGE_SIZE = 20;

/** Variants the branch has never had. The API leaves them out, but their first stock is requested here. */
const neverStocked = (products: Product[], stock: InventoryRecord[], branchId: string): InventoryRecord[] => {
  const known = new Set(stock.map(({ variantId }) => variantId));
  return products.flatMap(({ id, name, sku, variants }) =>
    variants
      .filter((variant) => !known.has(variant.id))
      .map(({ id: variantId, variantName, barcode }) => ({
        id: null,
        branchId,
        variantId,
        quantityOnHand: 0,
        quantityReserved: 0,
        quantityDamaged: 0,
        quantityAvailable: 0,
        lowStockThreshold: null,
        isLowStock: false,
        updatedAt: null,
        product: { id, name, sku },
        variant: { id: variantId, variantName, barcode },
      })),
  );
};

/** The quantities of one branch, where a change to them can be requested. */
export default function BranchStock({ branch }: { branch: Branch }) {
  const [search, setSearch] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [adjusting, setAdjusting] = useState<InventoryRecord | null>(null);
  const stock = useBranchStock(branch.id);
  const products = useAllProducts();
  const reload = useReloadStock();
  const wanted = search.trim().toLowerCase();
  const { page, goTo } = usePaging(`${branch.id} ${lowStockOnly} ${wanted}`);

  const failed = [stock, products].find(({ data, error }) => !data && error);
  const all = stock.data && products.data && [...stock.data, ...neverStocked(products.data, stock.data, branch.id)];
  const matches = all?.filter(
    ({ product, variant, isLowStock }) =>
      (!lowStockOnly || isLowStock) && [product.name, product.sku, variant.variantName, variant.barcode ?? ''].some((value) => value.toLowerCase().includes(wanted)),
  );
  const shown = matches && pageOf(matches, page, PAGE_SIZE);

  return (
    <section className="mb-6 rounded-2xl border bg-card shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4 sm:px-6">
        <div>
          <h2 className="font-semibold text-[var(--portal-ink)]">{branch.name} stock</h2>
          <p className="mt-1 text-xs text-[var(--portal-muted)]">Available quantity excludes reserved and damaged units.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative">
            <span className="sr-only">Search branch inventory</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search products or SKU" className="w-56 rounded-xl border bg-card px-3 py-2 text-sm" />
          </label>
          <label className="flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium text-[var(--portal-text)]">
            <input type="checkbox" checked={lowStockOnly} onChange={(event) => setLowStockOnly(event.target.checked)} className="accent-[var(--portal-green)]" />
            Low stock
          </label>
          <button type="button" onClick={reload} disabled={stock.isFetching} aria-label="Refresh inventory" className="rounded-xl border p-2 text-[var(--portal-muted)] hover:text-[var(--portal-ink)] disabled:opacity-50">
            <RefreshCw size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
      {failed ? <ErrorState error={failed.error} onRetry={() => void failed.refetch()} className="p-5 text-[var(--portal-danger)]" /> : !shown && <Loading label="Loading branch inventory…" />}
      {shown?.data.length === 0 && <Empty>{all?.length ? 'No inventory records match this view.' : 'There is nothing to stock yet. Add a product to the catalog first.'}</Empty>}
      {shown && shown.data.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-[var(--portal-canvas)] text-xs uppercase tracking-wide text-[var(--portal-muted)]">
              <tr><th className="px-5 py-3 font-semibold sm:px-6">Product</th><th className="px-5 py-3 font-semibold">Variant</th><th className="px-5 py-3 font-semibold">On hand</th><th className="px-5 py-3 font-semibold">Reserved</th><th className="px-5 py-3 font-semibold">Available</th><th className="px-5 py-3 font-semibold">Threshold</th><th className="px-5 py-3 font-semibold">Action</th></tr>
            </thead>
            <tbody className="divide-y">
              {shown.data.map((item) => (
                <tr key={item.variantId}>
                  <td data-label="Product" className="px-5 py-4 sm:px-6">
                    <Link href={`/portal/inventory/variants/${item.variantId}`} className="block font-semibold text-[var(--portal-ink)] hover:underline">{item.product.name}</Link>
                    <span className="mt-1 block text-xs text-[var(--portal-muted)]">SKU {item.product.sku}</span>
                  </td>
                  <td data-label="Variant" className="px-5 py-4">{item.variant.variantName}</td>
                  <td data-label="On hand" className="px-5 py-4">{item.quantityOnHand}</td>
                  <td data-label="Reserved" className="px-5 py-4">{item.quantityReserved}</td>
                  <td data-label="Available" className="px-5 py-4">
                    <span className="inline-flex items-center gap-1.5">
                      {item.isLowStock && <AlertTriangle size={14} className="text-amber-600" role="img" aria-label="Low stock" />}
                      {item.quantityAvailable}
                    </span>
                  </td>
                  <td data-label="Threshold" className="px-5 py-4">{item.lowStockThreshold ?? '—'}</td>
                  <td data-label="Action" className="px-5 py-4">
                    <button type="button" onClick={() => setAdjusting(item)} className="rounded-lg border px-3 py-2 text-xs font-semibold text-[var(--portal-ink)] hover:bg-[var(--portal-green-soft)]">Request adjustment</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager meta={shown?.meta ?? null} onPage={goTo} />

      {adjusting && (
        <Modal title="Request stock adjustment" description={`${adjusting.product.name} · ${adjusting.variant.variantName} · current on-hand ${adjusting.quantityOnHand}`} size="max-w-md" onClose={() => setAdjusting(null)}>
          <StockAdjustmentForm branchId={branch.id} variantId={adjusting.variantId} onClose={() => setAdjusting(null)} />
        </Modal>
      )}
    </section>
  );
}
