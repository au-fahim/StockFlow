'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { useAppForm } from '@/hook/form.hook';
import { useResendRegistration, useVerifyRegistration } from '@/hook/auth.hook';
import { verifyEmailSchema } from '@/schemas/auth.schema';

const digits = (value: string) => value.replace(/\D/g, '').slice(0, 6);

export default function VerifyEmailForm({ email, onVerified }: { email: string; onVerified: () => void }) {
  const verify = useVerifyRegistration();
  const resend = useResendRegistration();
  const busy = verify.isPending || resend.isPending;
  const form = useAppForm({
    defaultValues: { otp: '' },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: verifyEmailSchema },
    onSubmit: ({ value }) => verify.mutate({ email, otp: value.otp }, { onSuccess: onVerified }),
  });

  return (
    <form.AppForm>
      <form.Form className="space-y-5">
        <p className="text-sm text-center text-muted">We sent a six-digit code to <strong>{email}</strong>.</p>
        <form.AppField name="otp">
          {(field) => <field.FormField label="Verification code" format={digits} inputMode="numeric" autoComplete="one-time-code" className="text-center font-medium tracking-[0.4em]" />}
        </form.AppField>
        <form.Subscribe selector={(state) => state.values.otp.length === 6}>
          {(complete) => <button type="submit" className="btn btn-primary w-full" disabled={busy || !complete}>{verify.isPending ? 'Verifying…' : 'Verify and create account'}</button>}
        </form.Subscribe>
        <button type="button" className="w-full text-sm font-medium text-accent hover:underline disabled:opacity-50" onClick={() => resend.mutate(email)} disabled={busy}>
          Resend verification code
        </button>
      </form.Form>
    </form.AppForm>
  );
}
