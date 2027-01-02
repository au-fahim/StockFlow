'use client';

import Link from 'next/link';
import { CreditCard } from 'lucide-react';
import ErrorState from '@/components/shared/ErrorState';
import { Empty, Loading } from '@/components/ui/States';
import { useCards, useRemoveCard } from '@/hook/customer.hook';
import { confirmAction } from '@/libs/confirm';
import type { SavedCard } from '@/types/customer.type';
import { panel, small } from './ui';

export default function SavedCards() {
  const cards = useCards();
  const remove = useRemoveCard();

  const confirmRemove = async (card: SavedCard) => {
    if (await confirmAction(`Remove the card ending in ${card.last4}?`, 'Remove', true)) remove.mutate(card.id);
  };

  return (
    <div className="space-y-4 text-sm">
      <p className="max-w-2xl text-muted">Tick the save box on the Stripe payment page to keep a card for next time. Stripe stores the card; this shop never sees the full number.</p>
      {cards.isPending && <Loading label="Loading your cards…" className="py-2" />}
      {cards.isError && !cards.data && <ErrorState error={cards.error} onRetry={() => void cards.refetch()} className={panel} />}
      {cards.data?.length === 0 && <Empty icon={CreditCard} className={panel}>You have no saved cards yet. <Link href="/shop" className="font-medium text-ink underline">Browse the shop</Link></Empty>}
      {Boolean(cards.data?.length) && (
        <ul className="space-y-3">
          {cards.data?.map((card) => (
            <li key={card.id} className={`${panel} flex flex-wrap items-center justify-between gap-3`}>
              <span><strong className="capitalize">{card.brand}</strong> ending in {card.last4}<span className="block text-muted">Expires {String(card.expMonth).padStart(2, '0')}/{card.expYear}</span></span>
              <button type="button" className={small} disabled={remove.isPending} onClick={() => void confirmRemove(card)}>Remove</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
