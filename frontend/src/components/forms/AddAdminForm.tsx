'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { primaryClass } from '@/components/portal/ui';
import { useAppForm } from '@/hook/form.hook';
import { useAddAdmin } from '@/hook/member.hook';
import { confirmAction } from '@/libs/confirm';
import { addAdminSchema } from '@/schemas/member.schema';
import { resetAfterSave } from '@/utils/reset-form';

export default function AddAdminForm() {
  const add = useAddAdmin();
  const form = useAppForm({
    defaultValues: { email: '' },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: addAdminSchema },
    onSubmit: async ({ value, formApi }) => {
      const { email } = addAdminSchema.parse(value);
      if (await confirmAction(`Give ${email} full Admin access to this business?`, 'Make Admin')) add.mutate(email, { onSuccess: () => resetAfterSave(formApi, value) });
    },
  });

  return (
    <form.AppForm>
      <form.Form className="flex flex-wrap items-end gap-3 p-5">
        <div className="min-w-64 flex-1">
          <form.AppField name="email">{(field) => <field.FormField theme="panel" label="Account email" type="email" autoComplete="off" />}</form.AppField>
        </div>
        <button type="submit" className={primaryClass} disabled={add.isPending}>{add.isPending ? 'Adding…' : 'Add Admin'}</button>
      </form.Form>
    </form.AppForm>
  );
}
