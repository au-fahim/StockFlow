'use client';

import Link from 'next/link';
import { useState } from 'react';
import { MessageSquare, Star } from 'lucide-react';
import ReviewForm from '@/components/forms/ReviewForm';
import ErrorState from '@/components/shared/ErrorState';
import { Empty, Loading } from '@/components/ui/States';
import { useSession } from '@/hook/auth.hook';
import { useMyReview, useProductReviews, useRetryShop } from '@/hook/storefront.hook';
import type { StoreProduct } from '@/types/storefront.type';

const PAGE_SIZE = 10;

function Stars({ value }: { value: number }) {
  return (
    <span role="img" aria-label={`${value} out of 5 stars`} className="inline-flex text-accent">
      {[1, 2, 3, 4, 5].map((score) => <Star key={score} size={16} aria-hidden="true" fill={score <= Math.round(value) ? 'currentColor' : 'none'} />)}
    </span>
  );
}

function MyReviewPanel({ product, onChanged }: { product: Pick<StoreProduct, 'id' | 'slug'>; onChanged: () => void }) {
  const { status } = useSession();
  const mine = useMyReview(product.id, status === 'in');
  if (status === 'loading') return null;
  if (status !== 'in') return <p className="rounded-2xl bg-well p-5"><Link href={`/login?next=${encodeURIComponent(`/product/${product.slug}`)}`} className="font-semibold underline">Log in</Link> to review a product you bought.</p>;
  if (mine.isPending) return <Loading label="Loading your review…" rows={1} />;
  if (!mine.data) return <ErrorState error={mine.error} onRetry={() => void mine.refetch()} className="text-red-700" />;
  if (!mine.data.canReview) return <p className="rounded-2xl bg-well p-5">You can review this product after your order for it is completed.</p>;
  return <ReviewForm key={mine.data.review ? 'edit' : 'new'} product={product} review={mine.data.review} onChanged={onChanged} />;
}

export default function ProductReviews({ product }: { product: Pick<StoreProduct, 'id' | 'slug'> }) {
  const [page, setPage] = useState(1);
  const reviews = useProductReviews(product.slug, page);
  const { data } = reviews;
  const retry = useRetryShop();

  return (
    <section aria-labelledby="reviews-title">
      <h2 id="reviews-title" className="font-display text-3xl">Reviews</h2>
      {data && data.average !== null && <p className="mt-2 flex flex-wrap items-center gap-2 text-sm"><Stars value={data.average} /><strong>{data.average.toFixed(1)}</strong><span className="text-muted">from {data.count} {data.count === 1 ? 'review' : 'reviews'}</span></p>}
      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div>
          {reviews.isPending && <Loading label="Loading reviews…" className="py-2" />}
          {reviews.isError && !data && <ErrorState error={reviews.error} onRetry={retry} className="text-red-700" />}
          {data?.count === 0 && <Empty icon={MessageSquare} className="rounded-2xl bg-well">No reviews yet.</Empty>}
          <ul className="divide-y divide-line">
            {data?.items.map((item) => (
              <li key={item.id} className="py-4 first:pt-0">
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm"><Stars value={item.rating} /><strong>{item.name}</strong><span className="text-muted">{new Date(item.updatedAt).toLocaleDateString()}</span></p>
                {item.comment && <p className="mt-2 whitespace-pre-wrap break-words text-sm">{item.comment}</p>}
              </li>
            ))}
          </ul>
          {data && data.count > PAGE_SIZE && (
            <div className="mt-4 flex items-center gap-3 text-sm">
              <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)} className="btn btn-outline disabled:opacity-50">Newer</button>
              <button type="button" disabled={page * PAGE_SIZE >= data.count} onClick={() => setPage(page + 1)} className="btn btn-outline disabled:opacity-50">Older</button>
            </div>
          )}
        </div>
        <div className="text-sm"><MyReviewPanel product={product} onChanged={() => setPage(1)} /></div>
      </div>
    </section>
  );
}
