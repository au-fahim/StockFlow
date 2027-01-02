'use client';

import { Minus, Plus, Trash2 } from 'lucide-react';
import type { SaleLine } from '@/schemas/pos.schema';
import { amount } from '@/utils/amount';

interface SaleLinesProps {
  lines: SaleLine[];
  locked: boolean;
  onQuantity: (index: number, quantity: number) => void;
  onRemove: (index: number) => void;
}

/** The products of the open sale. Taking one from a quantity of 1 removes the line. */
export default function SaleLines({ lines, locked, onQuantity, onRemove }: SaleLinesProps) {
  if (!lines.length) return <p className="px-5 py-8 text-center text-sm text-[var(--portal-muted)]">Add an available product to start a sale.</p>;
  return (
    <div className="divide-y">
      {lines.map(({ product, quantity }, index) => (
        <div key={product.variantId} className="flex items-center gap-3 px-5 py-4">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-[var(--portal-ink)]">{product.productName}</p>
            <p className="mt-1 text-xs text-[var(--portal-muted)]">{product.variantName} · {amount(Number(product.price) * quantity)}</p>
          </div>
          <div className="flex items-center gap-1">
            <button type="button" aria-label={`Decrease ${product.productName} quantity`} disabled={locked} onClick={() => (quantity > 1 ? onQuantity(index, quantity - 1) : onRemove(index))} className="rounded-md border p-1.5 disabled:opacity-40"><Minus size={13} aria-hidden="true" /></button>
            <span className="w-7 text-center text-sm font-semibold">{quantity}</span>
            <button type="button" aria-label={`Increase ${product.productName} quantity`} disabled={locked || quantity >= product.quantityAvailable} onClick={() => onQuantity(index, quantity + 1)} className="rounded-md border p-1.5 disabled:opacity-40"><Plus size={13} aria-hidden="true" /></button>
            <button type="button" aria-label={`Remove ${product.productName}`} disabled={locked} onClick={() => onRemove(index)} className="ml-1 rounded-md p-1.5 text-[var(--portal-muted)] hover:text-red-700 disabled:opacity-40"><Trash2 size={14} aria-hidden="true" /></button>
          </div>
        </div>
      ))}
    </div>
  );
}
