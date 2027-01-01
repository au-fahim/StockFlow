'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { primaryClass } from '@/components/portal/ui';
import { useSaveBusinessSettings } from '@/hook/business.hook';
import { useAppForm } from '@/hook/form.hook';
import { businessSettingsSchema, type BusinessSettingsValues } from '@/schemas/business.schema';
import type { Business } from '@/types/business.type';
import { resetAfterSave } from '@/utils/reset-form';

const DEFAULT_RETURN_DAYS = 30;

const valuesOf = ({ name, slug, settings }: Business): BusinessSettingsValues => ({
  name,
  slug,
  returnWindowDays: String(typeof settings?.returnWindowDays === 'number' ? settings.returnWindowDays : DEFAULT_RETURN_DAYS),
});

export default function BusinessSettingsForm({ business }: { business: Business }) {
  const save = useSaveBusinessSettings(business);
  const form = useAppForm({
    defaultValues: valuesOf(business),
    validationLogic: revalidateLogic(),
    validators: { onDynamic: businessSettingsSchema },
    onSubmit: ({ value, formApi }) => save.mutate(businessSettingsSchema.parse(value), { onSuccess: (saved) => resetAfterSave(formApi, value, valuesOf(saved)) }),
  });

  return (
    <form.AppForm>
      <form.Form className="grid gap-4 p-5 sm:grid-cols-2">
        <form.AppField name="name">{(field) => <field.FormField theme="panel" label="Business name" maxLength={160} />}</form.AppField>
        <form.AppField name="slug">{(field) => <field.FormField theme="panel" label="Store address (slug)" maxLength={160} autoCapitalize="none" />}</form.AppField>
        <form.AppField name="returnWindowDays">{(field) => <field.FormField theme="panel" label="Return window (days)" type="number" min={0} max={365} step={1} />}</form.AppField>
        <div className="sm:col-span-2"><button type="submit" disabled={save.isPending} className={primaryClass}>{save.isPending ? 'Saving…' : 'Save settings'}</button></div>
      </form.Form>
    </form.AppForm>
  );
}
