'use client';

import Link from 'next/link';
import { useRemote, useSubmit } from '@/hook/useRemote';
import { api, type Wishlist as WishlistData } from '@/libs/api';
import { panel, small } from './ui';

export default function Wishlist() {
  const { data, error: loadError, loading, reload } = useRemote<WishlistData>('/wishlist');
  const { submit, busy } = useSubmit();
  const remove = async (id: string) => { if (await submit(() => api(`/wishlist/items/${id}`, 'DELETE'), 'Removed from your wishlist.')) reload(); };
  return (
    <div className="space-y-4">
      {loadError && <p role="alert" className={panel}>{loadError}</p>}
      {loading && <p role="status" className="text-sm text-muted">Loading…</p>}
      {data?.items.length === 0 && <p className={panel}>Nothing saved yet. <Link href="/shop" className="underline">Browse the shop</Link> and choose “Save to wishlist”.</p>}
      {data?.items.map((item) => {
        const onSale = item.product.status === 'PUBLISHED' && !item.product.deletedAt;
        return (
          <article key={item.id} className={`${panel} flex flex-wrap items-center gap-3 text-sm`}>
            <div className="min-w-48 flex-1"><p className="font-bold">{item.product.name}</p><p className="text-muted">{item.variantName}{!onSale && ' · No longer available'}</p></div>
            {onSale && <Link href={`/product/${item.product.slug}`} className={small}>View product</Link>}
            <button type="button" className={small} disabled={busy} onClick={() => void remove(item.id)}>Remove</button>
          </article>
        );
      })}
    </div>
  );
}
