'use client';

import { CreditCard } from 'lucide-react';
import { useAction, useData } from '@/hook/useApi';
import { api } from '@/libs/api';
import { confirmAction } from '@/libs/confirm';
import { panel, small } from './ui';
import { Empty, Loading } from '@/components/ui/States';

type Card = { id: string; brand: string; last4: string; expMonth: number; expYear: number };

export default function SavedCards() {
  const { data, error, load } = useData<Card[]>('/me/cards');
  const { run, busy } = useAction(load);
  const remove = async (card: Card) => {
    if (await confirmAction(`Remove the card ending in ${card.last4}?`)) void run(() => api(`/me/cards/${card.id}`, 'DELETE'), 'Card removed.');
  };
  return (
    <div className="space-y-4 text-sm">
      <p className="max-w-2xl text-muted">Tick the save box on the Stripe payment page to keep a card for next time. Stripe stores the card; this shop never sees the full number.</p>
      {error ? <p role="alert" className={panel}>{error} <button type="button" onClick={load} className="font-semibold underline">Try again</button></p>
        : !data ? <Loading label="Loading your cards…" className="py-2" />
        : !data.length ? <Empty icon={CreditCard} className={panel}>You have no saved cards yet.</Empty>
        : (
          <ul className="space-y-3">
            {data.map((card) => (
              <li key={card.id} className={`${panel} flex flex-wrap items-center justify-between gap-3`}>
                <span><strong className="capitalize">{card.brand}</strong> ending in {card.last4}<span className="block text-muted">Expires {String(card.expMonth).padStart(2, '0')}/{card.expYear}</span></span>
                <button type="button" className={small} disabled={busy} onClick={() => void remove(card)}>Remove</button>
              </li>
            ))}
          </ul>
        )}
    </div>
  );
}
