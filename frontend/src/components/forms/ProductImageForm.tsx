'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { primaryClass } from '@/components/portal/ui';
import { useAppForm } from '@/hook/form.hook';
import { useAddProductImage } from '@/hook/product.hook';
import { productImageSchema } from '@/schemas/product.schema';
import type { Product } from '@/types/product.type';
import { resetAfterSave } from '@/utils/reset-form';
import ImageField from './ImageField';

interface ProductImageFormProps {
  product: Product;
  label: string;
  submitLabel: string;
  className?: string;
}

export default function ProductImageForm({ product, label, submitLabel, className }: ProductImageFormProps) {
  const add = useAddProductImage(product);
  const form = useAppForm({
    defaultValues: { url: '' },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: productImageSchema },
    onSubmit: ({ value, formApi }) => add.mutate(productImageSchema.parse(value).url, { onSuccess: () => resetAfterSave(formApi, value) }),
  });

  return (
    <form.AppForm>
      <form.Form className={className}>
        <form.AppField name="url">{() => <ImageField label={label} />}</form.AppField>
        <button type="submit" className={primaryClass} disabled={add.isPending}>{add.isPending ? 'Saving image…' : submitLabel}</button>
      </form.Form>
    </form.AppForm>
  );
}
