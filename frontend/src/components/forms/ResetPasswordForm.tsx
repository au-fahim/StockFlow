'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { useAppForm } from '@/hook/form.hook';
import { resetPasswordSchema, type ResetPasswordValues } from '@/schemas/auth.schema';

interface ResetPasswordFormProps {
  email: string;
  saving: boolean;
  sending: boolean;
  onSubmit: (values: ResetPasswordValues) => void;
  onResend: () => void;
}

export default function ResetPasswordForm({ email, saving, sending, onSubmit, onResend }: ResetPasswordFormProps) {
  const busy = saving || sending;
  const form = useAppForm({
    defaultValues: { otp: '', newPassword: '', confirmPassword: '' },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: resetPasswordSchema },
    onSubmit: ({ value }) => onSubmit(value),
  });

  return (
    <form.AppForm>
      <form.Form className="space-y-5">
        <p className="text-sm text-muted">If an account uses <strong>{email}</strong>, a six-digit code is on its way.</p>
        <form.AppField name="otp">{(field) => <field.FormField label="Six-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="font-medium" />}</form.AppField>
        <form.AppField name="newPassword">{(field) => <field.FormField label="New password" type="password" autoComplete="new-password" className="font-medium" />}</form.AppField>
        <form.AppField name="confirmPassword">{(field) => <field.FormField label="Repeat new password" type="password" autoComplete="new-password" className="font-medium" />}</form.AppField>
        <button type="submit" disabled={busy} className="btn btn-primary w-full">{saving ? 'Saving…' : 'Change password'}</button>
        <button type="button" disabled={busy} onClick={onResend} className="w-full text-sm font-medium text-accent hover:underline disabled:opacity-50">Send a new code</button>
      </form.Form>
    </form.AppForm>
  );
}
