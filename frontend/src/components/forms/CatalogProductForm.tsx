'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { Plus } from 'lucide-react';
import { primaryClass } from '@/components/portal/ui';
import { useAppForm } from '@/hook/form.hook';
import { useSaveCatalogProduct } from '@/hook/product.hook';
import { catalogProductSchema, type CatalogProductValues } from '@/schemas/product.schema';
import type { Category, Product } from '@/types/product.type';
import { resetAfterSave } from '@/utils/reset-form';
import ImageField from './ImageField';

interface CatalogProductFormProps {
  /** The product being edited, or null to add one. Change the `key` with it. */
  product: Product | null;
  /** Undefined until they have loaded. */
  categories: Category[] | undefined;
  onSaved?: () => void;
  onCancel?: () => void;
}

/** A product with its first variant and image. The product page has the rest. */
export default function CatalogProductForm({ product, categories, onSaved, onCancel }: CatalogProductFormProps) {
  const save = useSaveCatalogProduct(product);
  const active = categories?.filter(({ status }) => status === 'ACTIVE');
  const options = categories?.filter(({ id, status }) => status === 'ACTIVE' || id === product?.categoryId) ?? (product ? [product.category] : []);
  const firstVariant = product?.variants[0];
  const savedImage = product?.images[0]?.url ?? '';
  const schema = catalogProductSchema(savedImage);

  const defaultValues: CatalogProductValues = {
    name: product?.name ?? '',
    sku: product?.sku ?? '',
    categoryId: product?.categoryId ?? active?.[0]?.id ?? '',
    variantName: firstVariant?.variantName ?? 'Standard',
    basePrice: firstVariant?.basePrice ?? '',
    barcode: firstVariant?.barcode ?? '',
    imageUrl: savedImage,
  };
  const form = useAppForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: schema },
    onSubmit: ({ value, formApi }) =>
      save.mutate(schema.parse(value), {
        onSuccess: () => {
          // The next new product is often in the same category.
          if (!product) resetAfterSave(formApi, value, { ...defaultValues, categoryId: value.categoryId }, { keepDefaultValues: true });
          onSaved?.();
        },
      }),
  });

  return (
    <form.AppForm>
      <form.Form className="space-y-3.5">
        <form.AppField name="name">{(field) => <field.FormField theme="catalog" label="Product name" maxLength={160} autoFocus={Boolean(product)} />}</form.AppField>
        <form.AppField name="sku">{(field) => <field.FormField theme="catalog" label="SKU" maxLength={100} />}</form.AppField>
        <form.AppField name="categoryId">
          {(field) => <field.FormSelect theme="catalog" label="Category" placeholder="Select category" options={options.map(({ id, name }) => ({ value: id, label: name }))} />}
        </form.AppField>
        <div className="grid grid-cols-2 gap-3">
          <form.AppField name="variantName">{(field) => <field.FormField theme="catalog" label="First variant" maxLength={160} />}</form.AppField>
          <form.AppField name="basePrice">{(field) => <field.FormField theme="catalog" label="Base price" type="number" min={0} step="0.01" />}</form.AppField>
        </div>
        <form.AppField name="barcode">{(field) => <field.FormField theme="catalog" label="Barcode (optional)" maxLength={100} />}</form.AppField>
        <form.AppField name="imageUrl">{() => <ImageField label="Product image (optional)" />}</form.AppField>
        <button type="submit" disabled={save.isPending || !options.length} className={`${primaryClass} w-full`}>
          <Plus size={16} aria-hidden="true" />
          {save.isPending ? 'Saving…' : product ? 'Save product' : 'Save draft'}
        </button>
        {onCancel && <button type="button" onClick={onCancel} className="w-full rounded-xl border px-4 py-2.5 text-sm font-semibold text-[var(--portal-muted)]">Cancel edit</button>}
        {!product && active?.length === 0 && <p className="text-xs text-[var(--portal-muted)]">Create an active category before adding a product.</p>}
      </form.Form>
    </form.AppForm>
  );
}
