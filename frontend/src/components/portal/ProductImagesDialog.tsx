'use client';

import ProductImageForm from '@/components/forms/ProductImageForm';
import { Modal } from '@/components/portal/ui';
import { useRemoveProductImage } from '@/hook/product.hook';
import { confirmAction } from '@/libs/confirm';
import type { Product } from '@/types/product.type';

export default function ProductImagesDialog({ product, onClose }: { product: Product; onClose: () => void }) {
  const remove = useRemoveProductImage(product.id);

  const confirmRemove = async (imageId: string) => {
    if (await confirmAction('Remove this image?', 'Remove', true)) remove.mutate(imageId);
  };

  return (
    <Modal title="Product images" description={product.name} onClose={onClose}>
      <ProductImageForm product={product} label="Product image" submitLabel="Save image to product" className="space-y-4 *:last:ml-auto *:last:flex" />
      {product.images.length ? (
        <ul className="mt-5 divide-y rounded-xl border">
          {product.images.map((image) => (
            <li key={image.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <a href={image.url} target="_blank" rel="noreferrer" className="min-w-0 truncate text-sm text-[var(--portal-green)] underline">{image.url}</a>
              <button type="button" disabled={remove.isPending} onClick={() => void confirmRemove(image.id)} className="shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold text-red-700 disabled:opacity-50">Remove</button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-5 rounded-xl border p-4 text-sm text-[var(--portal-muted)]">No product images yet.</p>
      )}
      <div className="mt-5 flex justify-end"><button type="button" onClick={onClose} className="rounded-xl border px-4 py-2 text-sm font-semibold text-[var(--portal-muted)]">Done</button></div>
    </Modal>
  );
}
