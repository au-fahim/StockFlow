'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { primaryClass } from '@/components/portal/ui';
import { useDeleteCategory, useSaveCategory } from '@/hook/category.hook';
import { useAppForm } from '@/hook/form.hook';
import { confirmAction } from '@/libs/confirm';
import { categorySchema } from '@/schemas/product.schema';
import type { Category } from '@/types/product.type';

interface EditCategoryFormProps {
  category: Category;
  categories: Category[];
  onDone: () => void;
}

/** Renames, moves or deletes a category. */
export default function EditCategoryForm({ category, categories, onDone }: EditCategoryFormProps) {
  const save = useSaveCategory(category.id);
  const remove = useDeleteCategory();
  const busy = save.isPending || remove.isPending;
  const form = useAppForm({
    defaultValues: { name: category.name, parentId: category.parentId ?? '' },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: categorySchema },
    onSubmit: ({ value }) => save.mutate(categorySchema.parse(value), { onSuccess: onDone }),
  });

  // A category cannot sit below itself.
  const isBelow = (item: Category): boolean => item.id === category.id || categories.some((parent) => parent.id === item.parentId && isBelow(parent));
  const parents = categories.filter((item) => !isBelow(item) && (item.status === 'ACTIVE' || item.id === category.parentId));

  const confirmDelete = async () => {
    if (await confirmAction(`Delete the category “${category.name}”?`, 'Delete', true)) remove.mutate(category.id, { onSuccess: onDone });
  };

  return (
    <form.AppForm>
      <form.Form className="space-y-4">
        <form.AppField name="name">{(field) => <field.FormField theme="panel" label="Name" maxLength={100} />}</form.AppField>
        <form.AppField name="parentId">
          {(field) => <field.FormSelect theme="panel" label="Parent category" options={[{ value: '', label: 'None (top level)' }, ...parents.map(({ id, name }) => ({ value: id, label: name }))]} />}
        </form.AppField>
        <div className="flex justify-between gap-2">
          <button type="button" disabled={busy} onClick={() => void confirmDelete()} className="rounded-xl border px-4 py-2.5 text-sm font-semibold text-red-700 disabled:opacity-50">{remove.isPending ? 'Deleting…' : 'Delete'}</button>
          <button type="submit" disabled={busy} className={primaryClass}>{save.isPending ? 'Saving…' : 'Save category'}</button>
        </div>
      </form.Form>
    </form.AppForm>
  );
}
