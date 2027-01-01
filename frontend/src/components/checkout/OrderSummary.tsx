import { formatPrice } from '@/libs/site';
import type { CartItem } from '@/providers/CartContext';
import type { CheckoutQuote } from '@/types/checkout.type';

interface OrderSummaryProps {
  cartItems: CartItem[];
  /** The server's prices. Until they are known, the prices saved in the bag are shown without a total. */
  quote?: CheckoutQuote;
  checking: boolean;
  delivery: boolean;
  /** The order button. */
  children: React.ReactNode;
}

export default function OrderSummary({ cartItems, quote, checking, delivery, children }: OrderSummaryProps) {
  const lines = quote
    ? quote.items.map((item) => ({ key: item.variantId, name: `${item.productName} · ${item.variantName}`, quantity: item.quantity, total: Number(item.lineTotal) }))
    : cartItems.map((item) => ({ key: item.id, name: `${item.name} · ${item.size}`, quantity: item.quantity, total: item.price * item.quantity }));
  return (
    <section className="mt-5 rounded-2xl border border-line bg-card p-5">
      <h2 className="font-semibold">Order summary</h2>
      <ul className="mt-4 divide-y divide-line">
        {lines.map((line) => <li key={line.key} className="flex justify-between gap-4 py-3 text-sm"><span>{line.name} × {line.quantity}</span><span className="font-medium">{formatPrice(line.total)}</span></li>)}
      </ul>
      {quote && (
        <dl className="mt-3 space-y-2 border-t border-line pt-4 text-sm">
          <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{formatPrice(Number(quote.subtotal))}</dd></div>
          {Number(quote.discountTotal) > 0 && <div className="flex justify-between"><dt className="text-muted">Discount</dt><dd>−{formatPrice(Number(quote.discountTotal))}</dd></div>}
          {delivery && <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd>{Number(quote.deliveryCharge) ? formatPrice(Number(quote.deliveryCharge)) : 'Free'}</dd></div>}
          <div className="flex justify-between text-lg font-semibold"><dt>Total</dt><dd>{formatPrice(Number(quote.grandTotal))}</dd></div>
        </dl>
      )}
      {checking && <p role="status" className="mt-3 text-sm text-muted">Checking prices and stock…</p>}
      {children}
    </section>
  );
}
