'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { primaryClass } from '@/components/portal/ui';
import { useAppForm } from '@/hook/form.hook';
import { useSaveProductDetails } from '@/hook/product.hook';
import { productDetailsSchema, type ProductDetailsValues } from '@/schemas/product.schema';
import type { Category, Product } from '@/types/product.type';
import { resetAfterSave } from '@/utils/reset-form';

const valuesOf = ({ name, sku, categoryId, description }: Product): ProductDetailsValues => ({ name, sku, categoryId, description: description ?? '' });

export default function ProductDetailsForm({ product, categories }: { product: Product; categories: Category[] }) {
  const save = useSaveProductDetails(product);
  const form = useAppForm({
    defaultValues: valuesOf(product),
    validationLogic: revalidateLogic(),
    validators: { onDynamic: productDetailsSchema },
    onSubmit: ({ value, formApi }) => save.mutate(productDetailsSchema.parse(value), { onSuccess: (saved) => resetAfterSave(formApi, value, valuesOf(saved)) }),
  });
  const options = categories.filter(({ id, status }) => status === 'ACTIVE' || id === product.categoryId);

  return (
    <form.AppForm>
      <form.Form className="grid gap-4 p-5 sm:grid-cols-2">
        <form.AppField name="name">{(field) => <field.FormField theme="panel" label="Name" maxLength={160} />}</form.AppField>
        <form.AppField name="sku">{(field) => <field.FormField theme="panel" label="SKU" maxLength={100} />}</form.AppField>
        <form.AppField name="categoryId">{(field) => <field.FormSelect theme="panel" label="Category" options={options.map(({ id, name }) => ({ value: id, label: name }))} />}</form.AppField>
        <div className="sm:col-span-2">
          <form.AppField name="description">{(field) => <field.FormTextarea theme="panel" label="Description" rows={4} maxLength={10_000} />}</form.AppField>
        </div>
        <div className="sm:col-span-2">
          <button type="submit" className={primaryClass} disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save product'}</button>
        </div>
      </form.Form>
    </form.AppForm>
  );
}
