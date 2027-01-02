'use client';

import { revalidateLogic, useSelector } from '@tanstack/react-form';
import { Star } from 'lucide-react';
import { useId } from 'react';
import { useAppForm } from '@/hook/form.hook';
import { useRemoveReview, useSaveReview } from '@/hook/storefront.hook';
import { confirmAction } from '@/libs/confirm';
import { useFieldContext } from '@/libs/form-context';
import { reviewSchema, type ReviewValues } from '@/schemas/storefront.schema';
import type { MyReview, StoreProduct } from '@/types/storefront.type';

const SCORES = [1, 2, 3, 4, 5];

function RatingField({ legend }: { legend: string }) {
  const errorId = useId();
  const field = useFieldContext<number>();
  const rating = useSelector(field.store, (state) => state.value);
  const problem: { message?: string } | undefined = useSelector(field.store, (state) => state.meta.errors[0]);
  return (
    <fieldset role="radiogroup" tabIndex={-1} aria-invalid={problem ? true : undefined} aria-describedby={problem ? errorId : undefined} className="outline-none">
      <legend className="font-semibold">{legend}</legend>
      <div className="mt-2 flex">
        {SCORES.map((score) => (
          <label key={score} className="grid size-11 cursor-pointer place-items-center rounded-full text-accent has-focus-visible:outline-2">
            <input type="radio" name={field.name} value={score} checked={rating === score} onChange={() => field.handleChange(score)} onBlur={field.handleBlur} className="sr-only" />
            <Star size={24} aria-hidden="true" fill={score <= rating ? 'currentColor' : 'none'} />
            <span className="sr-only">{score} {score === 1 ? 'star' : 'stars'}</span>
          </label>
        ))}
      </div>
      {problem && <p id={errorId} className="mt-1.5 text-sm text-destructive">{problem.message}</p>}
    </fieldset>
  );
}

interface ReviewFormProps {
  product: Pick<StoreProduct, 'id' | 'slug'>;
  /** The saved review, or null to write the first one. Change the `key` with it. */
  review: MyReview['review'];
  onChanged: () => void;
}

export default function ReviewForm({ product, review, onChanged }: ReviewFormProps) {
  const save = useSaveReview(product);
  const remove = useRemoveReview(product);
  const busy = save.isPending || remove.isPending;
  const defaultValues: ReviewValues = { rating: review?.rating ?? 0, comment: review?.comment ?? '' };
  const form = useAppForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: reviewSchema },
    onSubmit: ({ value }) => save.mutate(reviewSchema.parse(value), { onSuccess: onChanged }),
  });

  const removeReview = async () => {
    if (await confirmAction('Delete your review?', 'Delete review', true)) remove.mutate(undefined, { onSuccess: onChanged });
  };

  return (
    <form.AppForm>
      <form.Form className="rounded-2xl border border-line bg-card p-5">
        <form.AppField name="rating">{() => <RatingField legend={review ? 'Your review' : 'Write a review'} />}</form.AppField>
        <div className="mt-3">
          <form.AppField name="comment">{(field) => <field.FormTextarea theme="review" label="Comment (optional)" maxLength={1000} />}</form.AppField>
        </div>
        <div className="mt-3 flex flex-wrap gap-3">
          <button type="submit" disabled={busy} className="btn btn-primary disabled:opacity-50">{save.isPending ? 'Saving…' : review ? 'Update review' : 'Send review'}</button>
          {review && <button type="button" disabled={busy} onClick={() => void removeReview()} className="btn btn-outline disabled:opacity-50">{remove.isPending ? 'Deleting…' : 'Delete'}</button>}
        </div>
      </form.Form>
    </form.AppForm>
  );
}
