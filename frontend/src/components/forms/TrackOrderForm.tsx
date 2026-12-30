'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiError, errorMessage, type CustomerOrder } from '@/libs/api';

export default function TrackOrderForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [signedOut, setSignedOut] = useState(false);

  const find = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const number = String(new FormData(event.currentTarget).get('order')).trim().toUpperCase();
    setBusy(true);
    setError('');
    setSignedOut(false);
    try {
      const order = (await api<CustomerOrder[]>('/me/orders')).find((item) => item.orderNumber.toUpperCase() === number);
      if (order) router.push(`/dashboard/user/orders/${order.id}`);
      else setError('We could not find that number among your latest orders. Check it and try again.');
    } catch (problem) {
      if (problem instanceof ApiError && problem.status === 401) setSignedOut(true);
      else setError(errorMessage(problem));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="max-w-md">
      <form onSubmit={(event) => void find(event)} className="space-y-4">
        <input name="order" required placeholder="Order number, such as WEB-…" aria-label="Order number" className="w-full border border-line bg-white px-4 py-3 text-sm focus:border-primary focus:outline-none" />
        <button type="submit" disabled={busy} className="btn btn-dark w-full">{busy ? 'Looking…' : 'Track order'}</button>
      </form>
      {error && <p role="alert" className="mt-6 bg-well p-4 text-sm">{error}</p>}
      {signedOut && <p role="alert" className="mt-6 bg-well p-4 text-sm"><Link href="/login?next=%2Ftrack-order" className="underline">Sign in</Link> with the account you ordered from to see its status.</p>}
    </div>
  );
}
