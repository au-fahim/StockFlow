"use client";

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/libs/api';
import { nextPath } from '@/libs/nextPath';

export default function Register() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [step, setStep] = useState<'details' | 'verify'>('details');
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const beginRegistration = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    const address = String(body.email).trim().toLowerCase();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await api('/auth/register', 'POST', body);
      setEmail(address);
      setStep('verify');
      setMessage(`Enter the six-digit code sent to ${address}.`);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not start registration. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const verifyRegistration = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/auth/register/verify', 'POST', { email, otp });
      router.replace(nextPath('/dashboard/user'));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not verify your email. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const resendCode = async () => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await api('/auth/register/resend', 'POST', { email });
      setMessage('If registration is still pending, a new code has been sent.');
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not resend the code. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-white py-24 px-6">
      <div className="w-full max-w-md bg-white p-8 rounded-2xl border border-line">
        <h1 className="font-display text-4xl text-center mb-8">{step === 'details' ? 'Create Account' : 'Verify your email'}</h1>

        {step === 'details' ? <form className="space-y-6" onSubmit={(event) => void beginRegistration(event)}>
          <div>
            <label className="block font-medium mb-2">Full Name</label>
            <input 
              type="text"
              name="name"
              minLength={2}
              className="w-full px-4 py-3 bg-white border border-line rounded focus:outline-none focus:border-accent"
              required
            />
          </div>
          
          <div>
            <label className="block font-medium mb-2">Email Address</label>
            <input 
              type="email"
              name="email"
              autoComplete="email"
              className="w-full px-4 py-3 bg-white border border-line rounded focus:outline-none focus:border-accent"
              required
            />
          </div>

          <div>
            <label className="block font-medium mb-2">Phone (optional)</label>
            <input
              type="tel"
              name="phone"
              autoComplete="tel"
              className="w-full px-4 py-3 bg-white border border-line rounded focus:outline-none focus:border-accent"
            />
          </div>
          
          <div>
            <label className="block font-medium mb-2">Password</label>
            <input 
              type="password"
              name="password"
              minLength={8}
              maxLength={72}
              autoComplete="new-password"
              className="w-full px-4 py-3 bg-white border border-line rounded focus:outline-none focus:border-accent"
              required
            />
          </div>

          <button type="submit" className="btn btn-primary w-full" disabled={busy}>
            {busy ? 'Sending code…' : 'Continue'}
          </button>
        </form> : <form className="space-y-5" onSubmit={(event) => void verifyRegistration(event)}>
          <p className="text-sm text-center text-muted">We sent a six-digit code to <strong>{email}</strong>.</p>
          <label className="block font-medium">
            Verification code
            <input type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} className="mt-2 w-full px-4 py-3 text-center tracking-[0.4em] bg-white border border-line rounded focus:outline-none focus:border-accent" required />
          </label>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          {message && <p role="status" className="text-sm text-muted">{message}</p>}
          <button type="submit" className="btn btn-primary w-full" disabled={busy || otp.length !== 6}>
            {busy ? 'Verifying…' : 'Verify and create account'}
          </button>
          <button type="button" className="w-full text-sm font-medium text-accent hover:underline disabled:opacity-50" onClick={() => void resendCode()} disabled={busy}>
            Resend verification code
          </button>
        </form>}


        {step === 'details' && message && <p role="status" className="mt-5 text-center text-sm text-muted">{message}</p>}
        {step === 'details' && error && <p role="alert" className="mt-5 text-center text-sm text-red-600">{error}</p>}
        <p className="mt-8 text-center text-muted">
          Already have an account? <Link href="/login" className="text-accent font-medium hover:underline">Sign In</Link>
        </p>
      </div>
    </div>
  );
}
