'use client';

import Link from 'next/link';
import { Heart } from 'lucide-react';
import ErrorState from '@/components/shared/ErrorState';
import { Empty, Loading } from '@/components/ui/States';
import { useRemoveFromWishlist, useWishlist } from '@/hook/customer.hook';
import { panel, small } from './ui';

export default function Wishlist() {
  const wishlist = useWishlist();
  const remove = useRemoveFromWishlist();
  return (
    <div className="space-y-4">
      {wishlist.isPending && <Loading label="Loading your wishlist…" className="py-2" />}
      {wishlist.isError && !wishlist.data && <ErrorState error={wishlist.error} onRetry={() => void wishlist.refetch()} className={panel} />}
      {wishlist.data?.items.length === 0 && <Empty icon={Heart} className={panel}>Nothing saved yet. <Link href="/shop" className="font-medium text-ink underline">Browse the shop</Link> and choose “Save to wishlist”.</Empty>}
      {wishlist.data?.items.map((item) => {
        const onSale = item.product.status === 'PUBLISHED' && !item.product.deletedAt;
        return (
          <article key={item.id} className={`${panel} flex flex-wrap items-center gap-3 text-sm`}>
            <div className="min-w-48 flex-1"><p className="font-bold">{item.product.name}</p><p className="text-muted">{item.variantName}{!onSale && ' · No longer available'}</p></div>
            {onSale && <Link href={`/product/${item.product.slug}`} className={small}>View product</Link>}
            <button type="button" className={small} disabled={remove.isPending} onClick={() => remove.mutate(item.id)}>Remove</button>
          </article>
        );
      })}
    </div>
  );
}
