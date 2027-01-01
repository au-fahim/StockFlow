'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { primaryClass, secondaryClass } from '@/components/portal/ui';
import { useSaveDraft, useSubmitDraft } from '@/hook/draft.hook';
import { useAppForm } from '@/hook/form.hook';
import { confirmAction } from '@/libs/confirm';
import { draftContentSchema, type DraftContentValues } from '@/schemas/draft.schema';
import type { ProductDraft } from '@/types/draft.type';
import type { Category } from '@/types/product.type';
import { formatAttributes } from '@/utils/attributes';
import { resetAfterSave } from '@/utils/reset-form';

interface DraftContentFormProps {
  draft: ProductDraft;
  /** The active categories. */
  categories: Category[];
  editable: boolean;
}

export default function DraftContentForm({ draft, categories, editable }: DraftContentFormProps) {
  const save = useSaveDraft(draft.id);
  const submit = useSubmitDraft(draft.id);
  const busy = save.isPending || submit.isPending;
  const schema = draftContentSchema(draft.attributes);

  const valuesOf = (saved: ProductDraft): DraftContentValues => ({
    title: saved.title,
    categoryId: categories.find(({ id }) => id === saved.suggestedCategoryId)?.id ?? '',
    description: saved.description ?? '',
    attributes: formatAttributes(saved.attributes, '\n'),
    tags: saved.tags.join(', '),
    seoTitle: saved.seoTitle ?? '',
    seoDescription: saved.seoDescription ?? '',
  });
  const form = useAppForm({
    defaultValues: valuesOf(draft),
    validationLogic: revalidateLogic(),
    validators: { onDynamic: schema },
    onSubmit: ({ value, formApi }) => save.mutate(schema.parse(value), { onSuccess: (saved) => resetAfterSave(formApi, value, valuesOf(saved)) }),
  });

  const confirmSubmit = async () => {
    if (await confirmAction('Submit the last saved version for Admin review?', 'Submit', false)) submit.mutate();
  };

  return (
    <form.AppForm>
      <form.Form className="p-5">
        <fieldset disabled={!editable} className="grid gap-4 sm:grid-cols-2">
          <form.AppField name="title">{(field) => <field.FormField theme="panel" label="Title" maxLength={160} />}</form.AppField>
          <form.AppField name="categoryId">
            {(field) => <field.FormSelect theme="panel" label="Category" options={[{ value: '', label: 'Not chosen' }, ...categories.map(({ id, name }) => ({ value: id, label: name }))]} />}
          </form.AppField>
          <div className="sm:col-span-2">
            <form.AppField name="description">{(field) => <field.FormTextarea theme="panel" label="Description" rows={5} maxLength={10_000} />}</form.AppField>
          </div>
          <form.AppField name="attributes">{(field) => <field.FormTextarea theme="panel" label="Attributes, one per line, such as Colour: Blue" rows={4} />}</form.AppField>
          <form.AppField name="tags">{(field) => <field.FormTextarea theme="panel" label="Tags, separated by commas" rows={4} />}</form.AppField>
          <form.AppField name="seoTitle">{(field) => <field.FormField theme="panel" label="Search title" maxLength={160} />}</form.AppField>
          <form.AppField name="seoDescription">{(field) => <field.FormField theme="panel" label="Search description" maxLength={320} />}</form.AppField>
        </fieldset>
        {editable && (
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="submit" className={primaryClass} disabled={busy}>{save.isPending ? 'Saving…' : 'Save draft'}</button>
            <button type="button" className={secondaryClass} disabled={busy} onClick={() => void confirmSubmit()}>Submit for review</button>
          </div>
        )}
      </form.Form>
    </form.AppForm>
  );
}
