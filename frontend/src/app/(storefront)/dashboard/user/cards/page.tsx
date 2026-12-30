import type { Metadata } from 'next';
import SavedCards from '@/components/account/SavedCards';

export const metadata: Metadata = { title: 'Saved cards' };

export default function SavedCardsPage() {
  return (
    <div>
      <h1 className="mb-8 font-display text-4xl">Saved cards</h1>
      <SavedCards />
    </div>
  );
}
