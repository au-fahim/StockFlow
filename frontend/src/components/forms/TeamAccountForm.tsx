'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { useAppForm } from '@/hook/form.hook';
import { useCreateMember } from '@/hook/member.hook';
import { teamAccountSchema, type TeamAccountInput } from '@/schemas/member.schema';
import { resetAfterSave } from '@/utils/reset-form';

const roles = [{ value: 'STAFF', label: 'Staff' }, { value: 'MANAGER', label: 'Manager' }];
const defaultValues: TeamAccountInput = { email: '', password: '', role: 'STAFF' };

export default function TeamAccountForm() {
  const create = useCreateMember();
  const form = useAppForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: teamAccountSchema },
    onSubmit: ({ value, formApi }) => create.mutate(value, { onSuccess: () => resetAfterSave(formApi, value) }),
  });

  return (
    <form.AppForm>
      <form.Form className="grid gap-4 md:grid-cols-4">
        <form.AppField name="email">{(field) => <field.FormField theme="setup" label="Email" type="email" autoComplete="off" />}</form.AppField>
        <form.AppField name="password">{(field) => <field.FormField theme="setup" label="Initial password" type="password" maxLength={72} autoComplete="new-password" />}</form.AppField>
        <form.AppField name="role">{(field) => <field.FormSelect theme="setup" label="Role" native options={roles} />}</form.AppField>
        <div className="flex items-end">
          <button type="submit" disabled={create.isPending} className="w-full rounded-xl bg-[var(--portal-solid)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--portal-solid-hover)] disabled:opacity-50">{create.isPending ? 'Creating…' : 'Create account'}</button>
        </div>
      </form.Form>
    </form.AppForm>
  );
}
