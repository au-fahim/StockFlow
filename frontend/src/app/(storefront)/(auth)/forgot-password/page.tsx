'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { field } from '@/components/account/ui';
import { useSubmit } from '@/hook/useRemote';
import { api } from '@/libs/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [step, setStep] = useState<'email' | 'code' | 'done'>('email');
  const { submit, busy } = useSubmit();

  const sendCode = () => submit(() => api('/auth/forgot-password', 'POST', { email }), 'If an account uses this email, a six-digit code is on its way.');
  const requestCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (await sendCode()) setStep('code');
  };
  const reset = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const newPassword = String(form.get('newPassword'));
    const done = await submit(async () => {
      if (newPassword !== form.get('confirmPassword')) throw new Error('The two passwords do not match.');
      await api('/auth/reset-password', 'POST', { email, otp: form.get('otp'), newPassword });
    }, 'Your password has been changed.');
    if (done) setStep('done');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-card px-6 py-24">
      <div className="w-full max-w-md rounded-2xl border border-line bg-card p-8">
        <h1 className="mb-6 text-center font-display text-4xl">Reset password</h1>
        {step === 'email' && (
          <form onSubmit={(event) => void requestCode(event)} className="space-y-5">
            <label className="block font-medium">Email address<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className={`${field} mt-2`} /></label>
            <button type="submit" disabled={busy} className="btn btn-primary w-full">{busy ? 'Sending…' : 'Send reset code'}</button>
          </form>
        )}
        {step === 'code' && (
          <form onSubmit={(event) => void reset(event)} className="space-y-5">
            <p className="text-sm text-muted">If an account uses <strong>{email}</strong>, a six-digit code is on its way.</p>
            <label className="block font-medium">Six-digit code<input name="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required className={`${field} mt-2`} /></label>
            <label className="block font-medium">New password<input name="newPassword" type="password" autoComplete="new-password" minLength={8} maxLength={72} required className={`${field} mt-2`} /></label>
            <label className="block font-medium">Repeat new password<input name="confirmPassword" type="password" autoComplete="new-password" minLength={8} maxLength={72} required className={`${field} mt-2`} /></label>
            <button type="submit" disabled={busy} className="btn btn-primary w-full">{busy ? 'Saving…' : 'Change password'}</button>
            <button type="button" disabled={busy} onClick={() => void sendCode()} className="w-full text-sm font-medium text-accent hover:underline disabled:opacity-50">Send a new code</button>
          </form>
        )}
        {step === 'done' && <p className="text-center text-sm text-muted">Your password has been changed. You can sign in now.</p>}
        <p className="mt-8 text-center text-sm text-muted">
          <Link href="/login" className="font-medium text-accent hover:underline">Customer sign-in</Link> · <Link href="/portal/login" className="font-medium text-accent hover:underline">Management portal</Link>
        </p>
      </div>
    </div>
  );
}
