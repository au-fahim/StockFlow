'use client';

import { useRouter } from 'next/navigation';
import { Heart } from 'lucide-react';
import { useSession } from '@/hook/auth.hook';
import { useAddToWishlist, useRemoveFromWishlist, useWishlist } from '@/hook/customer.hook';
import { ApiError } from '@/libs/api';
import { loginPath } from '@/libs/nextPath';

export default function WishlistButton({ variantId }: { variantId: string }) {
  const router = useRouter();
  const { status } = useSession();
  const wishlist = useWishlist(status === 'in');
  const add = useAddToWishlist();
  const remove = useRemoveFromWishlist();
  const saved = wishlist.data?.items.find((item) => item.variantId === variantId);

  const toggle = () => {
    if (saved) remove.mutate(saved.id);
    else if (status === 'out' || status === 'left') router.push(loginPath());
    else add.mutate(variantId, {
      onError: (error) => {
        if (error instanceof ApiError && error.status === 401) router.push(loginPath());
      },
    });
  };

  return (
    <button type="button" onClick={toggle} disabled={add.isPending || remove.isPending} aria-pressed={Boolean(saved)} className="btn btn-outline mt-3 h-12 w-full disabled:opacity-50">
      <Heart size={18} aria-hidden="true" fill={saved ? 'currentColor' : 'none'} /> {saved ? 'Saved to wishlist' : 'Save to wishlist'}
    </button>
  );
}
