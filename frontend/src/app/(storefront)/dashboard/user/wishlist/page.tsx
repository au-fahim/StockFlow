import type { Metadata } from 'next';
import Wishlist from '@/components/account/Wishlist';

export const metadata: Metadata = { title: 'Wishlist' };

export default function WishlistPage() {
  return (
    <div>
      <h1 className="mb-8 font-display text-4xl">Wishlist</h1>
      <Wishlist />
    </div>
  );
}
