'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { useAppForm } from '@/hook/form.hook';
import { forgotPasswordSchema } from '@/schemas/auth.schema';

export default function ForgotPasswordForm({ pending, onSubmit }: { pending: boolean; onSubmit: (email: string) => void }) {
  const form = useAppForm({
    defaultValues: { email: '' },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: forgotPasswordSchema },
    onSubmit: ({ value }) => onSubmit(value.email),
  });

  return (
    <form.AppForm>
      <form.Form className="space-y-5">
        <form.AppField name="email">{(field) => <field.FormField label="Email address" type="email" autoComplete="email" className="font-medium" />}</form.AppField>
        <button type="submit" disabled={pending} className="btn btn-primary w-full">{pending ? 'Sending…' : 'Send reset code'}</button>
      </form.Form>
    </form.AppForm>
  );
}
