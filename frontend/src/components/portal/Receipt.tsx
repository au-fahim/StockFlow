'use client';

import { useEffect, useRef, useState } from 'react';
import { Download, FileText, Printer } from 'lucide-react';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { dateTime, label, Modal, money, Notice, primaryClass, secondaryClass } from '@/components/portal/ui';
import StoreLogo from '@/components/ui/StoreLogo';
import { useRemote } from '@/hook/useRemote';
import { useStorefrontBranding } from '@/hook/useStorefrontBranding';
import { orderCustomer, type BusinessOrder } from '@/libs/api';
import { businessBrand } from '@/libs/branding';
import { notify } from '@/libs/notify';
import { downloadReceipt, pageRule, printReceipt, receiptCss, type ReceiptPaper } from '@/libs/receipt';
import { Loading } from '@/components/ui/States';

const PAPER_KEY = 'stockflow.portal.receipt-paper';
const papers: { value: ReceiptPaper; label: string }[] = [{ value: 'thermal', label: 'Thermal, 80 mm' }, { value: 'a4', label: 'Standard, A4' }];

interface ReceiptProps {
  orderId: string;
  /** Places the buttons. Without it the receipt is inside a popup, which the browser cannot print by itself. */
  header?: (buttons: React.ReactNode) => React.ReactNode;
}

export default function Receipt({ orderId, header }: ReceiptProps) {
  const popup = !header;
  const { business, branches } = usePortalAccess();
  const branding = useStorefrontBranding();
  const { data, error, loading } = useRemote<BusinessOrder>(business && `/businesses/${business.id}/pos/orders/${orderId}/receipt`);
  const receipt = useRef<HTMLElement>(null);
  // The choice is only shown once the receipt has loaded, so the server never renders it.
  const [paper, setPaper] = useState<ReceiptPaper>(() => (typeof window !== 'undefined' && window.localStorage.getItem(PAPER_KEY) === 'a4' ? 'a4' : 'thermal'));
  const [saving, setSaving] = useState(false);
  const brand = businessBrand(business, branding);
  const branch = branches.find((item) => item.id === data?.branchId);
  const title = data ? `Receipt ${data.orderNumber}` : '';

  // Runs for the buttons and for Ctrl+P. The title becomes the suggested PDF file name.
  useEffect(() => {
    if (!title || popup) return;
    const page = document.createElement('style');
    let previousTitle = '';
    const before = () => {
      if (!receipt.current) return;
      page.textContent = pageRule(receipt.current, paper);
      document.head.append(page);
      previousTitle ||= document.title;
      document.title = title;
    };
    const after = () => {
      page.remove();
      if (previousTitle) document.title = previousTitle;
      previousTitle = '';
    };
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => {
      after();
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
    };
  }, [paper, popup, title]);

  const choosePaper = (value: ReceiptPaper) => {
    setPaper(value);
    window.localStorage.setItem(PAPER_KEY, value);
  };

  const print = () => {
    if (!popup) window.print();
    else if (receipt.current) void printReceipt(receipt.current, paper, title).catch(() => notify.error('Could not print the receipt. Try again.'));
  };

  const savePdf = () => {
    notify.info('In the print window, choose “Save as PDF” as the printer.');
    setTimeout(print, 600);
  };

  const download = async () => {
    if (!receipt.current) return;
    setSaving(true);
    try {
      await downloadReceipt(receipt.current, paper, title);
      notify.success('Receipt downloaded.');
    } catch {
      notify.error('Could not create the receipt file. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const customer = data && orderCustomer(data);
  const buttons = (
    <>
      <button type="button" className={primaryClass} disabled={!data} onClick={print}><Printer size={16} aria-hidden="true" />Print</button>
      <button type="button" className={secondaryClass} disabled={!data} onClick={savePdf}><FileText size={16} aria-hidden="true" />Save as PDF</button>
      <button type="button" className={secondaryClass} disabled={!data || saving} onClick={() => void download()}><Download size={16} aria-hidden="true" />{saving ? 'Preparing…' : 'Download HTML'}</button>
    </>
  );

  return (
    <div className="mx-auto w-full max-w-4xl print:max-w-none">
      <style>{receiptCss}</style>
      <div className="print:hidden">
        {header ? header(buttons) : <div className="mb-4 flex flex-wrap gap-2">{buttons}</div>}
        <Notice error={error} />
        {loading && <Loading label="Loading receipt…" />}
        {data && (
          <fieldset className="mb-5 flex flex-wrap items-center gap-2 text-sm">
            <legend className="sr-only">Paper size</legend>
            {papers.map((item) => (
              <label key={item.value} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border bg-card px-4 font-medium text-[var(--portal-text)] has-checked:border-[var(--portal-green)]! has-checked:bg-[var(--portal-green-soft)]">
                <input type="radio" name="paper" className="accent-[var(--portal-green)]" checked={paper === item.value} onChange={() => choosePaper(item.value)} />
                {item.label}
              </label>
            ))}
          </fieldset>
        )}
      </div>
      {data && (
        <div className="overflow-x-auto rounded-2xl border bg-[var(--portal-canvas)] p-3 sm:p-6 print:overflow-visible print:rounded-none print:border-0 print:bg-white print:p-0">
          <article ref={receipt} className={`receipt ${paper}`}>
            <header>
              <StoreLogo url={brand.logoUrl} size={60} />
              <h2>{brand.name}</h2>
              {branch && <p>{branch.name}</p>}
              {branch?.address && <small>{branch.address}</small>}
              {branch?.phone && <small>{branch.phone}</small>}
              <p className="number">{data.orderNumber}</p>
              <small>{dateTime(data.placedAt)}</small>
              {customer?.name && <small>Customer: {customer.name}</small>}
              {customer?.phone && <small>Mobile: {customer.phone}</small>}
            </header>
            <table className="items">
              <tbody>
                {data.items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      {item.productNameSnapshot}{item.variantSnapshot?.variantName ? ` · ${item.variantSnapshot.variantName}` : ''}
                      <small>{item.quantity} × {money(item.unitPrice)}{Number(item.discount) > 0 ? `, less ${money(item.discount)}` : ''}</small>
                    </td>
                    <td>{money(Number(item.unitPrice) * item.quantity - Number(item.discount))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <table className="totals">
              <tbody>
                <tr><th scope="row">Subtotal</th><td>{money(data.subtotal)}</td></tr>
                {Number(data.discountTotal) > 0 && <tr><th scope="row">Discount</th><td>−{money(data.discountTotal)}</td></tr>}
                {Number(data.deliveryCharge) > 0 && <tr><th scope="row">Delivery</th><td>{money(data.deliveryCharge)}</td></tr>}
                <tr className="total"><th scope="row">Total</th><td>{money(data.grandTotal)}</td></tr>
                {data.payments.map((payment) => <tr key={payment.id}><th scope="row">{label(payment.method)} · {label(payment.status)}</th><td>{money(payment.amount)}</td></tr>)}
              </tbody>
            </table>
            <footer>Thank you for shopping with us.</footer>
          </article>
        </div>
      )}
    </div>
  );
}

export function ReceiptDialog({ orderId, orderNumber, onClose }: { orderId: string; orderNumber: string; onClose: () => void }) {
  return <Modal title={`Receipt ${orderNumber}`} size="max-w-3xl" onClose={onClose}><Receipt orderId={orderId} /></Modal>;
}
