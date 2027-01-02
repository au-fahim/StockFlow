"use client";

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import GoogleSignIn from '@/components/account/GoogleSignIn';
import RegisterForm from '@/components/forms/RegisterForm';
import VerifyEmailForm from '@/components/forms/VerifyEmailForm';
import { useRegister } from '@/hook/auth.hook';
import { nextPath } from '@/libs/nextPath';
import { notify } from '@/libs/notify';
import type { RegisterValues } from '@/schemas/auth.schema';

export default function Register() {
  const router = useRouter();
  const register = useRegister();
  // Set once the code is sent, which opens the second step.
  const [email, setEmail] = useState('');

  const start = (values: RegisterValues) => register.mutate(values, {
    onSuccess: () => {
      const address = values.email.toLowerCase();
      setEmail(address);
      notify.info(`Enter the six-digit code sent to ${address}.`);
    },
  });
  const finish = () => {
    router.replace(nextPath('/'));
    router.refresh();
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-card py-24 px-6">
      <div className="w-full max-w-md bg-card p-8 rounded-2xl border border-line">
        <h1 className="font-display text-4xl text-center mb-8">{email ? 'Verify your email' : 'Create Account'}</h1>

        {email
          ? <VerifyEmailForm email={email} onVerified={finish} />
          : <RegisterForm pending={register.isPending} onSubmit={start} />}
        {!email && <GoogleSignIn />}

        <p className="mt-8 text-center text-muted">
          Already have an account? <Link href="/login" onClick={(event) => { event.preventDefault(); router.push(`/login${window.location.search}`); }} className="text-accent font-medium hover:underline">Sign In</Link>
        </p>
      </div>
    </div>
  );
}
