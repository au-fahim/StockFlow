'use client';

import Link from 'next/link';
import { useState } from 'react';
import ForgotPasswordForm from '@/components/forms/ForgotPasswordForm';
import ResetPasswordForm from '@/components/forms/ResetPasswordForm';
import { useRequestPasswordReset, useResetPassword } from '@/hook/auth.hook';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [step, setStep] = useState<'email' | 'code' | 'done'>('email');
  const request = useRequestPasswordReset();
  const reset = useResetPassword();

  const sendCode = (address: string) => request.mutate(address, {
    onSuccess: () => {
      setEmail(address);
      setStep('code');
    },
  });

  return (
    <div className="flex min-h-screen items-center justify-center bg-card px-6 py-24">
      <div className="w-full max-w-md rounded-2xl border border-line bg-card p-8">
        <h1 className="mb-6 text-center font-display text-4xl">Reset password</h1>
        {step === 'email' && <ForgotPasswordForm pending={request.isPending} onSubmit={sendCode} />}
        {step === 'code' && (
          <ResetPasswordForm
            email={email}
            saving={reset.isPending}
            sending={request.isPending}
            onSubmit={({ otp, newPassword }) => reset.mutate({ email, otp, newPassword }, { onSuccess: () => setStep('done') })}
            onResend={() => request.mutate(email)}
          />
        )}
        {step === 'done' && <p className="text-center text-sm text-muted">Your password has been changed. You can sign in now.</p>}
        <p className="mt-8 text-center text-sm text-muted">
          <Link href="/login" className="font-medium text-accent hover:underline">Customer sign-in</Link> · <Link href="/portal/login" className="font-medium text-accent hover:underline">Management portal</Link>
        </p>
      </div>
    </div>
  );
}
