import Image from 'next/image';
import Link from 'next/link';
import { formatPrice } from '@/libs/site';
import type { CartItem } from '@/providers/CartContext';
import type { CheckoutQuote } from '@/types/checkout.type';

interface OrderSummaryProps {
  cartItems: CartItem[];
  /** The server's prices. Until they are known, the prices saved in the bag are shown without a total. */
  quote?: CheckoutQuote;
  checking: boolean;
  delivery: boolean;
  /** What happens next, shown under the button. */
  note: string;
  /** The order button. */
  children: React.ReactNode;
}

function Row({ label, value, className = '' }: { label: string; value?: string; className?: string }) {
  return (
    <div className={`flex items-center justify-between gap-4 ${className}`}>
      <dt>{label}</dt>
      <dd className="tabular-nums text-ink">{value ?? <span aria-hidden="true" className="block h-4 w-20 rounded-md bg-foreground/10 motion-safe:animate-pulse" />}</dd>
    </div>
  );
}

export default function OrderSummary({ cartItems, quote, checking, delivery, note, children }: OrderSummaryProps) {
  const pictures = new Map(cartItems.map((item) => [item.variantId, item.img]));
  const lines = quote
    ? quote.items.map((item) => ({ key: item.variantId, img: pictures.get(item.variantId), name: item.productName, variant: item.variantName, quantity: item.quantity, total: Number(item.lineTotal) }))
    : cartItems.map((item) => ({ key: item.id, img: item.img, name: item.name, variant: item.size, quantity: item.quantity, total: item.price * item.quantity }));
  const count = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const price = (amount?: string) => (amount === undefined ? undefined : formatPrice(Number(amount)));
  return (
    <section aria-label="Order summary" className="rounded-2xl border border-line p-5 sm:p-7 lg:sticky lg:top-24">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-xl font-semibold">Order summary</h2>
        <Link href="/cart" className="link-underline text-sm">Edit bag</Link>
      </div>
      <p className="mt-1 text-sm text-muted">{count} {count === 1 ? 'item' : 'items'}</p>
      <ul className="mt-3 lg:max-h-[38dvh] lg:overflow-y-auto">
        {lines.map((line) => (
          <li key={line.key} className="flex items-center gap-4 py-2.5 text-sm">
            <span className="relative size-16 shrink-0 rounded-lg bg-well">
              {line.img && <Image src={line.img} alt="" fill unoptimized sizes="64px" className="rounded-lg object-cover" />}
              <span className="absolute -right-2 -top-2 grid h-5 min-w-5 place-items-center rounded-full bg-ink px-1 text-[11px] font-semibold tabular-nums text-surface"><span className="sr-only">Quantity </span>{line.quantity}</span>
            </span>
            <span className="min-w-0 flex-1 break-words">
              <span className="block font-semibold">{line.name}</span>
              {line.variant && <span className="mt-0.5 block text-muted">{line.variant}</span>}
            </span>
            <span className="font-semibold tabular-nums">{formatPrice(line.total)}</span>
          </li>
        ))}
      </ul>
      {(quote || checking) && (
        <dl className="mt-3 space-y-2.5 border-t border-line pt-4 text-sm text-muted">
          <Row label="Subtotal" value={price(quote?.subtotal)} />
          {Number(quote?.discountTotal) > 0 && <Row label="Discount" value={`−${price(quote?.discountTotal)}`} />}
          {delivery && <Row label="Delivery" value={quote && !Number(quote.deliveryCharge) ? 'Free' : price(quote?.deliveryCharge)} />}
          <Row label="Total" value={price(quote?.grandTotal)} className="border-t border-line pt-3.5 text-lg font-semibold text-ink" />
        </dl>
      )}
      {children}
      <p role="status" className="mt-3 min-h-5 text-center text-sm leading-5 text-muted">{note}</p>
    </section>
  );
}
