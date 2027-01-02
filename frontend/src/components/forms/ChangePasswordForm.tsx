'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { panel } from '@/components/account/ui';
import { useChangePassword } from '@/hook/auth.hook';
import { useAppForm } from '@/hook/form.hook';
import { changePasswordSchema } from '@/schemas/auth.schema';

export default function ChangePasswordForm() {
  const change = useChangePassword();
  const form = useAppForm({
    defaultValues: { currentPassword: '', newPassword: '' },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: changePasswordSchema },
    onSubmit: ({ value, formApi }) => change.mutate(value, { onSuccess: () => formApi.reset() }),
  });

  return (
    <form.AppForm>
      <form.Form className={`${panel} space-y-3`}>
        <h2 className="text-xl font-bold">Change password</h2>
        <form.AppField name="currentPassword">{(field) => <field.FormField theme="compact" label="Current password" type="password" autoComplete="current-password" />}</form.AppField>
        <form.AppField name="newPassword">{(field) => <field.FormField theme="compact" label="New password (8+ characters)" type="password" autoComplete="new-password" />}</form.AppField>
        <button type="submit" className="btn btn-primary" disabled={change.isPending}>{change.isPending ? 'Changing…' : 'Change password'}</button>
      </form.Form>
    </form.AppForm>
  );
}
