'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { actionClass, primaryClass } from '@/components/portal/ui';
import { useApproveDraft } from '@/hook/draft.hook';
import { useAppForm } from '@/hook/form.hook';
import { approveDraftSchema } from '@/schemas/draft.schema';
import type { ProductDraft } from '@/types/draft.type';
import type { Category } from '@/types/product.type';

const newVariant = (variantName = '') => ({ variantName, basePrice: '', costPrice: '', barcode: '' });

interface ApproveDraftFormProps {
  draft: ProductDraft;
  /** The active categories. */
  categories: Category[];
}

/** Adds what the AI cannot know, such as the price, and publishes the draft as a product. */
export default function ApproveDraftForm({ draft, categories }: ApproveDraftFormProps) {
  const approve = useApproveDraft(draft.id);
  const schema = approveDraftSchema(draft.attributes);
  const form = useAppForm({
    defaultValues: {
      sku: '',
      categoryId: categories.find(({ id }) => id === draft.suggestedCategoryId)?.id ?? '',
      variants: [newVariant('Standard')],
      note: '',
    },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: schema },
    onSubmit: ({ value }) => approve.mutate(schema.parse(value)),
  });

  return (
    <form.AppForm>
      <form.Form className="space-y-4 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <form.AppField name="sku">{(field) => <field.FormField theme="panel" label="SKU" maxLength={100} />}</form.AppField>
          <form.AppField name="categoryId">
            {(field) => <field.FormSelect theme="panel" label="Category" placeholder="Choose a category" options={categories.map(({ id, name }) => ({ value: id, label: name }))} />}
          </form.AppField>
        </div>
        <form.Field name="variants" mode="array">
          {(variants) => (
            <>
              {variants.state.value.map((_variant, index) => (
                <fieldset key={index} className="grid gap-3 rounded-xl border p-4 sm:grid-cols-4">
                  <form.AppField name={`variants[${index}].variantName`}>{(field) => <field.FormField theme="panel" label="Variant" maxLength={160} />}</form.AppField>
                  <form.AppField name={`variants[${index}].basePrice`}>{(field) => <field.FormField theme="panel" label="Price" type="number" min={0} step="0.01" />}</form.AppField>
                  <form.AppField name={`variants[${index}].costPrice`}>{(field) => <field.FormField theme="panel" label="Cost (optional)" type="number" min={0} step="0.01" />}</form.AppField>
                  <form.AppField name={`variants[${index}].barcode`}>{(field) => <field.FormField theme="panel" label="Barcode (optional)" maxLength={100} />}</form.AppField>
                  {variants.state.value.length > 1 && <button type="button" className={`${actionClass} w-fit`} onClick={() => variants.removeValue(index)}>Remove variant</button>}
                </fieldset>
              ))}
              <button type="button" className={actionClass} onClick={() => variants.pushValue(newVariant())}>Add another variant</button>
            </>
          )}
        </form.Field>
        <form.AppField name="note">{(field) => <field.FormField theme="panel" label="Note (optional)" maxLength={1000} />}</form.AppField>
        <button type="submit" className={primaryClass} disabled={approve.isPending}>{approve.isPending ? 'Publishing…' : 'Approve and publish'}</button>
      </form.Form>
    </form.AppForm>
  );
}
