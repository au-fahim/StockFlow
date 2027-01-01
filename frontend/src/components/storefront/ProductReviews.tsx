'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { MessageSquare, Star } from 'lucide-react';
import { useRemote, useSubmit } from '@/hook/useRemote';
import { api } from '@/libs/api';
import { confirmAction } from '@/libs/confirm';
import { notify } from '@/libs/notify';
import { useSession } from '@/providers/SessionProvider';
import { Empty, Loading } from '@/components/ui/States';

interface ReviewList {
  average: number | null;
  count: number;
  items: { id: string; name: string; rating: number; comment: string | null; updatedAt: string }[];
}
interface MyReview {
  canReview: boolean;
  review: { rating: number; comment: string | null } | null;
}

const PAGE_SIZE = 10;
const SCORES = [1, 2, 3, 4, 5];

function Stars({ value }: { value: number }) {
  return (
    <span role="img" aria-label={`${value} out of 5 stars`} className="inline-flex text-accent">
      {SCORES.map((score) => <Star key={score} size={16} aria-hidden="true" fill={score <= Math.round(value) ? 'currentColor' : 'none'} />)}
    </span>
  );
}

function ReviewForm({ productId, mine, onChanged }: { productId: string; mine: MyReview; onChanged: () => void }) {
  const [rating, setRating] = useState(mine.review?.rating ?? 0);
  const { submit, busy } = useSubmit();

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const comment = String(new FormData(event.currentTarget).get('comment') ?? '').trim();
    if (!rating) return notify.warning('Choose how many stars you give.');
    if (await submit(() => api(`/me/reviews/${productId}`, 'PUT', { rating, ...(comment ? { comment } : {}) }), 'Thank you. Your review is saved.')) onChanged();
  };
  const remove = async () => {
    if (!(await confirmAction('Delete your review?'))) return;
    if (await submit(() => api(`/me/reviews/${productId}`, 'DELETE'), 'Your review is deleted.')) onChanged();
  };

  return (
    <form onSubmit={(event) => void save(event)} className="rounded-2xl border border-line bg-card p-5">
      <fieldset>
        <legend className="font-semibold">{mine.review ? 'Your review' : 'Write a review'}</legend>
        <div className="mt-2 flex">
          {SCORES.map((score) => (
            <label key={score} className="grid size-11 cursor-pointer place-items-center rounded-full text-accent has-focus-visible:outline-2">
              <input type="radio" name="rating" value={score} checked={rating === score} onChange={() => setRating(score)} className="sr-only" />
              <Star size={24} aria-hidden="true" fill={score <= rating ? 'currentColor' : 'none'} />
              <span className="sr-only">{score} {score === 1 ? 'star' : 'stars'}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="mt-3 block text-sm font-medium">Comment (optional)
        <textarea name="comment" maxLength={1000} rows={3} defaultValue={mine.review?.comment ?? ''} className="mt-2 w-full rounded-xl border border-line bg-card p-3 font-normal" />
      </label>
      <div className="mt-3 flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className="btn btn-primary disabled:opacity-50">{mine.review ? 'Update review' : 'Send review'}</button>
        {mine.review && <button type="button" disabled={busy} onClick={() => void remove()} className="btn btn-outline disabled:opacity-50">Delete</button>}
      </div>
    </form>
  );
}

export default function ProductReviews({ storeSlug, productSlug, productId }: { storeSlug: string; productSlug: string; productId: string }) {
  const { status } = useSession();
  const [page, setPage] = useState(1);
  const reviews = useRemote<ReviewList>(`/storefront/${storeSlug}/products/${productSlug}/reviews?page=${page}`);
  const mine = useRemote<MyReview>(status === 'in' ? `/me/reviews/${productId}` : null);
  const { data } = reviews;

  return (
    <section aria-labelledby="reviews-title">
      <h2 id="reviews-title" className="font-display text-3xl">Reviews</h2>
      {data && data.average !== null && <p className="mt-2 flex flex-wrap items-center gap-2 text-sm"><Stars value={data.average} /><strong>{data.average.toFixed(1)}</strong><span className="text-muted">from {data.count} {data.count === 1 ? 'review' : 'reviews'}</span></p>}
      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div>
          {reviews.loading && <Loading label="Loading reviews…" className="py-2" />}
          {reviews.error && <p role="alert" className="text-sm text-red-700">{reviews.error}</p>}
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
        <div className="text-sm">
          {status !== 'in' && status !== 'loading' && <p className="rounded-2xl bg-well p-5"><Link href={`/login?next=${encodeURIComponent(`/product/${productSlug}`)}`} className="font-semibold underline">Log in</Link> to review a product you bought.</p>}
          {mine.data && (mine.data.canReview
            ? <ReviewForm key={mine.data.review ? 'edit' : 'new'} productId={productId} mine={mine.data} onChanged={() => { setPage(1); mine.reload(); reviews.reload(); }} />
            : <p className="rounded-2xl bg-well p-5">You can review this product after your order for it is completed.</p>)}
        </div>
      </div>
    </section>
  );
}
