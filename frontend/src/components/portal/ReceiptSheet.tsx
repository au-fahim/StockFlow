import { dateTime, label, money } from '@/components/portal/ui';
import StoreLogo from '@/components/ui/StoreLogo';
import type { Brand } from '@/libs/branding';
import type { ReceiptPaper } from '@/libs/receipt';
import type { Branch } from '@/types/business.type';
import type { BusinessOrder } from '@/types/business-order.type';
import { itemName, itemTotal, orderCustomer } from '@/utils/order';

interface ReceiptSheetProps {
  order: BusinessOrder;
  paper: ReceiptPaper;
  brand: Brand;
  branch?: Branch;
  ref: React.Ref<HTMLElement>;
}

/** The part that is printed and downloaded. Its look comes from `receiptCss`. */
export default function ReceiptSheet({ order, paper, brand, branch, ref }: ReceiptSheetProps) {
  const customer = orderCustomer(order);
  return (
    <article ref={ref} className={`receipt ${paper}`}>
      <header>
        <StoreLogo url={brand.logoUrl} size={60} />
        <h2>{brand.name}</h2>
        {branch && <p>{branch.name}</p>}
        {branch?.address && <small>{branch.address}</small>}
        {branch?.phone && <small>{branch.phone}</small>}
        <p className="number">{order.orderNumber}</p>
        <small>{dateTime(order.placedAt)}</small>
        {customer.name && <small>Customer: {customer.name}</small>}
        {customer.phone && <small>Mobile: {customer.phone}</small>}
      </header>
      <table className="items">
        <tbody>
          {order.items.map((item) => (
            <tr key={item.id}>
              <td>
                {itemName(item)}
                <small>{item.quantity} × {money(item.unitPrice)}{Number(item.discount) > 0 ? `, less ${money(item.discount)}` : ''}</small>
              </td>
              <td>{money(itemTotal(item))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <table className="totals">
        <tbody>
          <tr><th scope="row">Subtotal</th><td>{money(order.subtotal)}</td></tr>
          {Number(order.discountTotal) > 0 && <tr><th scope="row">Discount</th><td>−{money(order.discountTotal)}</td></tr>}
          {Number(order.deliveryCharge) > 0 && <tr><th scope="row">Delivery</th><td>{money(order.deliveryCharge)}</td></tr>}
          <tr className="total"><th scope="row">Total</th><td>{money(order.grandTotal)}</td></tr>
          {order.payments.map((payment) => <tr key={payment.id}><th scope="row">{label(payment.method)} · {label(payment.status)}</th><td>{money(payment.amount)}</td></tr>)}
        </tbody>
      </table>
      <footer>Thank you for shopping with us.</footer>
    </article>
  );
}
