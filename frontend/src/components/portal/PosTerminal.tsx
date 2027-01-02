'use client';

import { useState } from 'react';
import { revalidateLogic } from '@tanstack/react-form';
import { ReceiptText } from 'lucide-react';
import PosProducts from '@/components/portal/PosProducts';
import { ReceiptDialog } from '@/components/portal/Receipt';
import SaleLines from '@/components/portal/SaleLines';
import { PageHeader } from '@/components/portal/ui';
import { useAppForm } from '@/hook/form.hook';
import { useCompleteSale, usePosSummary } from '@/hook/pos.hook';
import { notify } from '@/libs/notify';
import { saleSchema, type SaleLine, type SaleValues } from '@/schemas/pos.schema';
import type { BusinessOrder } from '@/types/business-order.type';
import type { Branch } from '@/types/business.type';
import type { PosProduct } from '@/types/pos.type';
import { amount } from '@/utils/amount';

const newSale: SaleValues = { items: [], customerName: '', customerPhone: '' };
const shadow = 'shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]';
const totalOf = (lines: SaleLine[]) => lines.reduce((sum, { product, quantity }) => sum + Number(product.price) * quantity, 0);
const unitsOf = (lines: SaleLine[]) => lines.reduce((sum, { quantity }) => sum + quantity, 0);

export default function PosTerminal({ branch }: { branch: Branch }) {
  const summary = usePosSummary(branch.id);
  const sale = useCompleteSale(branch.id);
  const [completed, setCompleted] = useState<BusinessOrder | null>(null);
  const [showReceipt, setShowReceipt] = useState(false);
  const form = useAppForm({
    defaultValues: newSale,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: saleSchema },
    onSubmit: async ({ value, formApi }) => {
      // A failure is shown as a message, and the sale stays open.
      const order = await sale.mutateAsync(saleSchema.parse(value)).catch(() => null);
      if (!order) return;
      setCompleted(order);
      formApi.reset();
    },
  });

  /** Reads the lines at the moment of adding, because several scans can be answered at once. */
  const addProduct = (product: PosProduct) => {
    if (form.state.isSubmitting) {
      notify.warning(`${product.productName} was not added. Wait until this sale is completed.`);
      return;
    }
    const lines = form.state.values.items;
    const index = lines.findIndex((line) => line.product.variantId === product.variantId);
    const quantity = (lines[index]?.quantity ?? 0) + 1;
    if (quantity > product.quantityAvailable) {
      notify.warning(index < 0 ? 'This variant is out of stock at the selected branch.' : 'Cart quantity cannot exceed available branch stock.');
      return;
    }
    if (index < 0) form.pushFieldValue('items', { product, quantity });
    else form.replaceFieldValue('items', index, { product, quantity });
  };

  return (
    <div className="mx-auto w-full max-w-[1440px]">
      <PageHeader eyebrow="Branch operations" title="Point of sale" description={`${branch.name} · cash sales are validated against current available inventory.`}>
        <div className="rounded-2xl border bg-card px-4 py-3 text-right">
          <p className="text-xs font-medium text-[var(--portal-muted)]">Today&apos;s completed sales</p>
          {!summary.data && summary.error
            ? <button type="button" onClick={() => void summary.refetch()} className="mt-1 text-sm font-semibold text-[var(--portal-danger)] underline">Could not load. Try again</button>
            : <p className="mt-1 text-xl font-semibold text-[var(--portal-ink)]">{summary.data?.completedSales ?? '—'} <span className="text-sm font-normal text-[var(--portal-muted)]">· {summary.data ? amount(summary.data.grossSales) : '—'}</span></p>}
        </div>
      </PageHeader>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_390px]">
        <PosProducts branchId={branch.id} locked={sale.isPending} onAdd={addProduct} />
        <form.AppForm>
          <form.Form className={`h-fit min-w-0 rounded-2xl border bg-card ${shadow}`}>
            <form.Field name="items" mode="array">
              {({ state: { value: lines }, replaceValue, removeValue }) => (
                <>
                  <div className="flex items-center justify-between border-b px-5 py-4">
                    <div>
                      <h2 className="font-semibold text-[var(--portal-ink)]">Current sale</h2>
                      <p className="mt-1 text-xs text-[var(--portal-muted)]">{unitsOf(lines)} items · cash payment</p>
                    </div>
                    <ReceiptText size={18} className="text-[var(--portal-green)]" aria-hidden="true" />
                  </div>
                  <SaleLines lines={lines} locked={sale.isPending} onQuantity={(index, quantity) => replaceValue(index, { ...lines[index], quantity })} onRemove={removeValue} />
                  <div className="border-t px-5 py-4">
                    <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
                      <form.AppField name="customerName">{(field) => <field.FormField theme="panel" label="Customer name" maxLength={100} autoComplete="off" disabled={sale.isPending} />}</form.AppField>
                      <form.AppField name="customerPhone">{(field) => <field.FormField theme="panel" label="Mobile number" type="tel" inputMode="tel" maxLength={25} autoComplete="off" placeholder="01712345678" disabled={sale.isPending} />}</form.AppField>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-[var(--portal-muted)]">Total</span>
                      <span className="text-lg font-semibold text-[var(--portal-ink)]">{amount(totalOf(lines))}</span>
                    </div>
                    <button type="submit" disabled={sale.isPending || lines.length === 0} className="mt-4 w-full rounded-xl bg-[var(--portal-solid)] px-4 py-3 text-sm font-semibold text-white hover:bg-[var(--portal-solid-hover)] disabled:cursor-not-allowed disabled:opacity-50">{sale.isPending ? 'Validating and completing…' : 'Complete cash sale'}</button>
                  </div>
                </>
              )}
            </form.Field>
          </form.Form>
        </form.AppForm>
      </div>
      {completed && (
        <section className={`mt-5 rounded-2xl border bg-card p-5 ${shadow}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-[var(--portal-ink)]">Sale complete · {completed.orderNumber}</h2>
              <p className="mt-1 text-sm text-[var(--portal-muted)]">{completed.items.length} lines · total {amount(completed.grandTotal)} · cash payment</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setShowReceipt(true)} className="rounded-xl bg-[var(--portal-solid)] px-3 py-2 text-xs font-semibold text-white">Open receipt</button>
              <button type="button" onClick={() => setCompleted(null)} className="rounded-xl border px-3 py-2 text-xs font-semibold text-[var(--portal-muted)]">Dismiss</button>
            </div>
          </div>
        </section>
      )}
      {showReceipt && completed && <ReceiptDialog orderId={completed.id} orderNumber={completed.orderNumber} onClose={() => setShowReceipt(false)} />}
    </div>
  );
}
