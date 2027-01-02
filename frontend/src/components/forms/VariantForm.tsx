'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { primaryClass } from '@/components/portal/ui';
import { useAppForm } from '@/hook/form.hook';
import { useSaveVariant } from '@/hook/product.hook';
import { variantSchema, type VariantValues } from '@/schemas/product.schema';
import type { ProductVariant } from '@/types/product.type';
import { formatAttributes } from '@/utils/attributes';

interface VariantFormProps {
  productId: string;
  /** The variant being edited, or null to add one. */
  variant: ProductVariant | null;
  onSaved: () => void;
}

export default function VariantForm({ productId, variant, onSaved }: VariantFormProps) {
  const save = useSaveVariant(productId, variant);
  const schema = variantSchema(variant?.attributes);
  const defaultValues: VariantValues = {
    variantName: variant?.variantName ?? '',
    barcode: variant?.barcode ?? '',
    basePrice: variant?.basePrice ?? '',
    costPrice: variant?.costPrice ?? '',
    attributes: formatAttributes(variant?.attributes, '\n'),
  };
  const form = useAppForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: schema },
    onSubmit: ({ value }) => save.mutate(schema.parse(value), { onSuccess: onSaved }),
  });

  return (
    <form.AppForm>
      <form.Form className="grid gap-4 sm:grid-cols-2">
        <form.AppField name="variantName">{(field) => <field.FormField theme="panel" label="Name" maxLength={160} />}</form.AppField>
        <form.AppField name="barcode">{(field) => <field.FormField theme="panel" label="Barcode" maxLength={100} />}</form.AppField>
        <form.AppField name="basePrice">{(field) => <field.FormField theme="panel" label="Price" type="number" min={0} step="0.01" />}</form.AppField>
        <form.AppField name="costPrice">{(field) => <field.FormField theme="panel" label="Cost (optional)" type="number" min={0} step="0.01" />}</form.AppField>
        <div className="sm:col-span-2">
          <form.AppField name="attributes">{(field) => <field.FormTextarea theme="panel" label="Attributes, one per line, such as Size: M" rows={3} />}</form.AppField>
        </div>
        <button type="submit" className={primaryClass} disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save variant'}</button>
      </form.Form>
    </form.AppForm>
  );
}
