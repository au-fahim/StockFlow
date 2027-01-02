'use client';

import { useState } from 'react';
import { revalidateLogic } from '@tanstack/react-form';
import { actionClass, Field, inputClass, primaryClass } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import { useAppForm } from '@/hook/form.hook';
import { useSuppliers, useUpdatePurchaseOrder } from '@/hook/procurement.hook';
import { useAllProducts } from '@/hook/product.hook';
import { purchaseOrderSchema, type PurchaseOrderValues } from '@/schemas/procurement.schema';
import type { Branch } from '@/types/business.type';
import type { PurchaseOrder } from '@/types/procurement.type';
import { purchaseOptions } from '@/utils/purchase-options';

const newLine = () => ({ variantId: '', quantity: '1', unitCost: '' });

/** Keeps the saved choice in the list, also when it is no longer active. */
const withCurrent = (list: { id: string; name: string }[], current: { id: string; name: string }) =>
  (list.some(({ id }) => id === current.id) ? list : [current, ...list]).map(({ id, name }) => ({ value: id, label: name }));

interface PurchaseOrderFormProps {
  order: PurchaseOrder;
  branches: Branch[];
  onSaved: () => void;
}

/** Changes a draft purchase order with all its lines. */
export default function PurchaseOrderForm({ order, branches, onSaved }: PurchaseOrderFormProps) {
  const save = useUpdatePurchaseOrder(order.id);
  const suppliers = useSuppliers();
  const products = useAllProducts();
  const [search, setSearch] = useState('');
  const failed = [suppliers, products].find(({ data, error }) => !data && error);

  const ordered = order.items.map(({ variant }) => ({ value: variant.id, label: `${variant.product.name} · ${variant.variantName}`, costPrice: null }));
  const listed = purchaseOptions(products.data);
  const variants = [...listed, ...ordered.filter(({ value }) => !listed.some((option) => option.value === value))];
  const wanted = search.trim().toLowerCase();

  const defaultValues: PurchaseOrderValues = {
    supplierId: order.supplierId,
    destinationBranchId: order.destinationBranchId,
    notes: order.notes ?? '',
    items: order.items.map(({ variantId, quantity, unitCost }) => ({ variantId, quantity: String(quantity), unitCost })),
  };
  const form = useAppForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: purchaseOrderSchema },
    onSubmit: ({ value }) => save.mutate(purchaseOrderSchema.parse(value), { onSuccess: onSaved }),
  });

  const suggestCost = (index: number, variantId: string) => {
    const cost = variants.find(({ value }) => value === variantId)?.costPrice;
    if (cost && !form.getFieldValue(`items[${index}].unitCost`)) form.setFieldValue(`items[${index}].unitCost`, cost);
  };

  return (
    <form.AppForm>
      {failed && <ErrorState error={failed.error} onRetry={() => void failed.refetch()} className="mb-4 text-[var(--portal-danger)]" />}
      <form.Form className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <form.AppField name="supplierId">{(field) => <field.FormSelect theme="panel" label="Supplier" options={withCurrent(suppliers.data?.filter(({ status }) => status === 'ACTIVE') ?? [], order.supplier)} />}</form.AppField>
          <form.AppField name="destinationBranchId">{(field) => <field.FormSelect theme="panel" label="Deliver to" options={withCurrent(branches, order.destinationBranch)} />}</form.AppField>
        </div>
        <Field label="Find products"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Filter the product lists below" className={inputClass} /></Field>
        <form.Field name="items" mode="array">
          {(items) => (
            <>
              {items.state.value.map((_line, index) => (
                <fieldset key={index} className="grid gap-3 rounded-xl border p-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <form.AppField name={`items[${index}].variantId`} listeners={{ onChange: ({ value }) => suggestCost(index, value) }}>
                      {(field) => <field.FormSelect theme="panel" label="Product" placeholder="Choose a product" options={variants.filter(({ value, label }) => value === field.state.value || label.toLowerCase().includes(wanted))} />}
                    </form.AppField>
                  </div>
                  <form.AppField name={`items[${index}].quantity`}>{(field) => <field.FormField theme="panel" label="Quantity" type="number" min={1} step={1} />}</form.AppField>
                  <form.AppField name={`items[${index}].unitCost`}>{(field) => <field.FormField theme="panel" label="Unit cost" type="number" min={0} step="0.01" />}</form.AppField>
                  {items.state.value.length > 1 && <button type="button" className={`${actionClass} w-fit`} onClick={() => items.removeValue(index)}>Remove item</button>}
                </fieldset>
              ))}
              <button type="button" className={actionClass} disabled={items.state.value.length >= 100} onClick={() => items.pushValue(newLine())}>Add item</button>
            </>
          )}
        </form.Field>
        <form.AppField name="notes">{(field) => <field.FormTextarea theme="panel" label="Notes" rows={2} maxLength={2000} />}</form.AppField>
        <button type="submit" className={primaryClass} disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save purchase order'}</button>
      </form.Form>
    </form.AppForm>
  );
}
