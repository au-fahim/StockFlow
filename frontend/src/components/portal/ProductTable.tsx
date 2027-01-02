'use client';

import Link from 'next/link';
import { Archive, Image as ImageIcon, Store } from 'lucide-react';
import { useArchiveProduct, useTogglePublished } from '@/hook/product.hook';
import { confirmAction } from '@/libs/confirm';
import type { Product } from '@/types/product.type';

const action = 'inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold text-[var(--portal-ink)] disabled:opacity-50';

interface ProductTableProps {
  products: Product[];
  onEdit: (product: Product) => void;
  onBranches: (product: Product) => void;
  onImages: (product: Product) => void;
  onArchived: (product: Product) => void;
}

export default function ProductTable({ products, onEdit, onBranches, onImages, onArchived }: ProductTableProps) {
  const toggle = useTogglePublished();
  const archive = useArchiveProduct();

  const confirmArchive = async (product: Product) => {
    if (await confirmAction(`Archive “${product.name}”? This will remove it from active catalog listings.`, 'Archive', true)) archive.mutate(product, { onSuccess: () => onArchived(product) });
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="bg-[var(--portal-canvas)] text-xs uppercase tracking-wide text-[var(--portal-muted)]">
          <tr><th className="px-5 py-3 font-semibold">Product</th><th className="px-5 py-3 font-semibold">Category</th><th className="px-5 py-3 font-semibold">Variants</th><th className="px-5 py-3 font-semibold">Status</th><th className="px-5 py-3 font-semibold">Actions</th></tr>
        </thead>
        <tbody className="divide-y">
          {products.map((product) => {
            const saving = [toggle, archive].some(({ isPending, variables }) => isPending && variables.id === product.id);
            return (
              <tr key={product.id}>
                <td data-label="Product" className="px-5 py-4">
                  <Link href={`/portal/admin/catalog/${product.id}`} className="block font-semibold text-[var(--portal-ink)] hover:underline">{product.name}</Link>
                  <span className="mt-1 block text-xs text-[var(--portal-muted)]">SKU {product.sku}</span>
                </td>
                <td data-label="Category" className="px-5 py-4">{product.category.name}</td>
                <td data-label="Variants" className="px-5 py-4">{product.variants.length}</td>
                <td data-label="Status" className="px-5 py-4"><span className="rounded-full bg-[var(--portal-canvas)] px-2.5 py-1 text-xs font-semibold">{product.status}</span></td>
                <td data-label="Actions" className="px-5 py-4">
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => onBranches(product)} className={action}><Store size={13} aria-hidden="true" />Branches</button>
                    <button type="button" disabled={saving} onClick={() => onEdit(product)} className={action}>Edit</button>
                    <button type="button" onClick={() => onImages(product)} className={action}><ImageIcon size={13} aria-hidden="true" />Images ({product.images.length})</button>
                    <button type="button" disabled={saving} onClick={() => toggle.mutate(product)} className={action}>{product.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}</button>
                    <button type="button" disabled={saving} onClick={() => void confirmArchive(product)} aria-label={`Archive ${product.name}`} className="rounded-lg p-2 text-[var(--portal-muted)] hover:bg-red-50 hover:text-red-700 disabled:opacity-50"><Archive size={15} aria-hidden="true" /></button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
