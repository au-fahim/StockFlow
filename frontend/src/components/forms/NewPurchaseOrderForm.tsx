'use client';

import { useEffect } from 'react';
import { revalidateLogic } from '@tanstack/react-form';
import { Plus } from 'lucide-react';
import { primaryClass } from '@/components/portal/ui';
import { useAppForm } from '@/hook/form.hook';
import { useCreatePurchaseOrder } from '@/hook/procurement.hook';
import { purchaseOrderSchema } from '@/schemas/procurement.schema';
import type { Branch } from '@/types/business.type';
import type { Supplier } from '@/types/procurement.type';
import type { Product } from '@/types/product.type';
import { purchaseOptions } from '@/utils/purchase-options';
import { resetAfterSave } from '@/utils/reset-form';

interface NewPurchaseOrderFormProps {
  /** Undefined until they have loaded. */
  suppliers: Supplier[] | undefined;
  products: Product[] | undefined;
  branches: Branch[];
  branchId: string;
  /** The supplier that was just added, which the order is probably for. */
  newSupplierId: string;
}

/** A draft with its first product. The page of the order can add more. */
export default function NewPurchaseOrderForm({ suppliers, products, branches, branchId, newSupplierId }: NewPurchaseOrderFormProps) {
  const create = useCreatePurchaseOrder();
  const active = suppliers?.filter(({ status }) => status === 'ACTIVE') ?? [];
  const variants = purchaseOptions(products);
  const form = useAppForm({
    defaultValues: { supplierId: active[0]?.id ?? '', destinationBranchId: branchId, notes: '', items: [{ variantId: '', quantity: '1', unitCost: '' }] },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: purchaseOrderSchema },
    onSubmit: ({ value, formApi }) =>
      create.mutate(purchaseOrderSchema.parse(value), {
        onSuccess: () => resetAfterSave(formApi, value, { ...value, notes: '', items: [{ variantId: value.items[0].variantId, quantity: '1', unitCost: '' }] }, { keepDefaultValues: true }),
      }),
  });

  useEffect(() => {
    if (newSupplierId) form.setFieldValue('supplierId', newSupplierId);
  }, [form, newSupplierId]);

  return (
    <form.AppForm>
      <form.Form>
        <div className="grid gap-3 sm:grid-cols-2">
          <form.AppField name="supplierId">{(field) => <field.FormSelect theme="catalog" label="Supplier" placeholder="Select supplier" options={active.map(({ id, name }) => ({ value: id, label: name }))} />}</form.AppField>
          <form.AppField name="destinationBranchId">{(field) => <field.FormSelect theme="catalog" label="Destination branch" placeholder="Select branch" options={branches.map(({ id, name }) => ({ value: id, label: name }))} />}</form.AppField>
          <form.AppField name="items[0].variantId">{(field) => <field.FormSelect theme="catalog" label="Product variant" placeholder="Select variant" options={variants} />}</form.AppField>
          <form.AppField name="items[0].quantity">{(field) => <field.FormField theme="catalog" label="Quantity" type="number" min={1} step={1} />}</form.AppField>
          <form.AppField name="items[0].unitCost">{(field) => <field.FormField theme="catalog" label="Unit cost" type="number" min={0} step="0.01" />}</form.AppField>
          <form.AppField name="notes">{(field) => <field.FormField theme="catalog" label="Notes" maxLength={2000} />}</form.AppField>
        </div>
        <button type="submit" disabled={create.isPending || !active.length || !variants.length} className={`${primaryClass} mt-4 w-full`}>
          <Plus size={15} aria-hidden="true" />
          {create.isPending ? 'Saving…' : 'Save purchase order draft'}
        </button>
        {suppliers && !active.length && <p className="mt-2 text-xs text-[var(--portal-muted)]">Add an active supplier before creating purchase orders.</p>}
        {products && !variants.length && <p className="mt-2 text-xs text-[var(--portal-muted)]">Publish a product before creating purchase orders.</p>}
      </form.Form>
    </form.AppForm>
  );
}
