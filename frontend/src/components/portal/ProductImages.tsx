'use client';

import Image from 'next/image';
import ProductImageForm from '@/components/forms/ProductImageForm';
import { actionClass, Card } from '@/components/portal/ui';
import { Empty } from '@/components/ui/States';
import { useOrderProductImages, useRemoveProductImage } from '@/hook/product.hook';
import { confirmAction } from '@/libs/confirm';
import type { Product } from '@/types/product.type';

export default function ProductImages({ product }: { product: Product }) {
  const { images } = product;
  const reorder = useOrderProductImages(product.id);
  const remove = useRemoveProductImage(product.id);
  const busy = reorder.isPending || remove.isPending;

  const move = (index: number, step: number) => {
    const order = [...images];
    [order[index], order[index + step]] = [order[index + step], order[index]];
    reorder.mutate(order);
  };
  const confirmRemove = async (imageId: string) => {
    if (await confirmAction('Remove this image?', 'Remove', true)) remove.mutate(imageId);
  };

  return (
    <Card title="Images" description="The first image is used across the store.">
      {images.length === 0 && <Empty>No images yet.</Empty>}
      <ul className="divide-y">
        {images.map((image, index) => (
          <li key={image.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
            <Image unoptimized src={image.url} alt="" width={56} height={56} className="size-14 rounded-lg border object-contain" />
            <a href={image.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-sm text-[var(--portal-green)] underline">{image.url}</a>
            <div className="flex gap-1.5">
              <button type="button" className={actionClass} disabled={busy || index === 0} onClick={() => move(index, -1)}>Move up</button>
              <button type="button" className={actionClass} disabled={busy || index === images.length - 1} onClick={() => move(index, 1)}>Move down</button>
              <button type="button" className={actionClass} disabled={busy} onClick={() => void confirmRemove(image.id)}>Remove</button>
            </div>
          </li>
        ))}
      </ul>
      <ProductImageForm product={product} label="Add an image" submitLabel="Save image" className="space-y-3 border-t p-5" />
    </Card>
  );
}
