'use client';

import { useRouter } from 'next/navigation';
import { revalidateLogic } from '@tanstack/react-form';
import { primaryClass } from '@/components/portal/ui';
import { useGenerateDraft } from '@/hook/draft.hook';
import { useAppForm } from '@/hook/form.hook';
import { generateDraftSchema } from '@/schemas/draft.schema';
import type { Category } from '@/types/product.type';
import ImageField from './ImageField';

interface GenerateDraftFormProps {
  categories: Category[];
  /** Staff cannot upload files, so they enter the address of an image. */
  canUpload: boolean;
}

export default function GenerateDraftForm({ categories, canUpload }: GenerateDraftFormProps) {
  const router = useRouter();
  const generate = useGenerateDraft();
  const form = useAppForm({
    defaultValues: { text: '', imageUrl: '', categoryId: '', brandHint: '', modelHint: '' },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: generateDraftSchema },
    onSubmit: ({ value }) => generate.mutate(generateDraftSchema.parse(value), { onSuccess: ({ draft }) => router.push(`/portal/drafts/${draft.id}`) }),
  });

  return (
    <form.AppForm>
      <form.Form className="space-y-4 p-5">
        <form.AppField name="text">{(field) => <field.FormTextarea theme="panel" label="Product notes" rows={4} maxLength={2000} placeholder="Name, material, size, what is in the box…" />}</form.AppField>
        <form.AppField name="imageUrl">
          {(field) => (canUpload ? <ImageField label="Product image (optional)" /> : <field.FormField theme="panel" label="Image URL (optional)" type="url" placeholder="https://…" />)}
        </form.AppField>
        <form.AppField name="categoryId">
          {(field) => <field.FormSelect theme="panel" label="Category (optional)" options={[{ value: '', label: 'Let AI suggest one' }, ...categories.map(({ id, name }) => ({ value: id, label: name }))]} />}
        </form.AppField>
        <div className="grid grid-cols-2 gap-3">
          <form.AppField name="brandHint">{(field) => <field.FormField theme="panel" label="Brand" maxLength={120} />}</form.AppField>
          <form.AppField name="modelHint">{(field) => <field.FormField theme="panel" label="Model" maxLength={120} />}</form.AppField>
        </div>
        <button type="submit" className={`${primaryClass} w-full`} disabled={generate.isPending}>{generate.isPending ? 'Creating draft, up to 30 seconds…' : 'Create draft'}</button>
      </form.Form>
    </form.AppForm>
  );
}
