'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { Check } from 'lucide-react';
import { primaryClass } from '@/components/portal/ui';
import { useCreateCategory } from '@/hook/category.hook';
import { useAppForm } from '@/hook/form.hook';
import { categorySchema } from '@/schemas/product.schema';
import { resetAfterSave } from '@/utils/reset-form';

const schema = categorySchema.pick({ name: true });

export default function CategoryForm() {
  const create = useCreateCategory();
  const form = useAppForm({
    defaultValues: { name: '' },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: schema },
    onSubmit: ({ value, formApi }) => create.mutate(schema.parse(value).name, { onSuccess: () => resetAfterSave(formApi, value) }),
  });

  return (
    <form.AppForm>
      <form.Form>
        <form.AppField name="name">{(field) => <field.FormField theme="catalog" label="Category name" maxLength={100} />}</form.AppField>
        <button type="submit" disabled={create.isPending} className={`${primaryClass} mt-4 w-full`}>
          <Check size={16} aria-hidden="true" />
          {create.isPending ? 'Saving…' : 'Create category'}
        </button>
      </form.Form>
    </form.AppForm>
  );
}
