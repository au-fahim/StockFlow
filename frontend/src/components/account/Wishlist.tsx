'use client';

import Link from 'next/link';
import { Heart } from 'lucide-react';
import ErrorState from '@/components/shared/ErrorState';
import PageButtons from '@/components/shared/PageButtons';
import { Empty, Loading } from '@/components/ui/States';
import { useRemoveFromWishlist, useWishlist } from '@/hook/customer.hook';
import { usePaging } from '@/hook/paging.hook';
import { pageOf } from '@/utils/pages';
import { panel, small } from './ui';

const PAGE_SIZE = 10;

export default function Wishlist() {
  const wishlist = useWishlist();
  const remove = useRemoveFromWishlist();
  const { page, goTo } = usePaging();
  const shown = wishlist.data && pageOf(wishlist.data.items, page, PAGE_SIZE);
  return (
    <div data-paged className="scroll-mt-24 space-y-4">
      {wishlist.isPending && <Loading label="Loading your wishlist…" className="py-2" />}
      {wishlist.isError && !wishlist.data && <ErrorState error={wishlist.error} onRetry={() => void wishlist.refetch()} className={panel} />}
      {shown?.data.length === 0 && <Empty icon={Heart} className={panel}>Nothing saved yet. <Link href="/shop" className="font-medium text-ink underline">Browse the shop</Link> and choose “Save to wishlist”.</Empty>}
      {shown?.data.map((item) => {
        const onSale = item.product.status === 'PUBLISHED' && !item.product.deletedAt;
        return (
          <article key={item.id} className={`${panel} flex flex-wrap items-center gap-3 text-sm`}>
            <div className="min-w-48 flex-1"><p className="font-bold">{item.product.name}</p><p className="text-muted">{item.variantName}{!onSale && ' · No longer available'}</p></div>
            {onSale && <Link href={`/product/${item.product.slug}`} className={small}>View product</Link>}
            <button type="button" className={small} disabled={remove.isPending} onClick={() => remove.mutate(item.id)}>Remove</button>
          </article>
        );
      })}
      <PageButtons label="Pages of your wishlist" meta={shown?.meta} onPage={goTo} />
    </div>
  );
}
