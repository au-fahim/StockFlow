'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Heart } from 'lucide-react';
import { useRemote } from '@/hook/useRemote';
import { api, ApiError, errorMessage, type Wishlist } from '@/libs/api';

export default function WishlistButton({ variantId }: { variantId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  // Guests get an error here, which only means nothing is saved yet.
  const wishlist = useRemote<Wishlist>('/wishlist');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const saved = wishlist.data?.items.find((item) => item.variantId === variantId);
  const toggle = async () => {
    setBusy(true);
    setError('');
    try {
      if (saved) await api(`/wishlist/items/${saved.id}`, 'DELETE');
      else await api('/wishlist/items', 'POST', { variantId });
      wishlist.reload();
    } catch (problem) {
      if (problem instanceof ApiError && problem.status === 401) router.push(`/login?next=${encodeURIComponent(pathname)}`);
      else setError(errorMessage(problem));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <button type="button" onClick={() => void toggle()} disabled={busy} aria-pressed={Boolean(saved)} className="btn btn-outline mt-3 h-12 w-full disabled:opacity-50">
        <Heart size={18} aria-hidden="true" fill={saved ? 'currentColor' : 'none'} /> {saved ? 'Saved to wishlist' : 'Save to wishlist'}
      </button>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    </>
  );
}
