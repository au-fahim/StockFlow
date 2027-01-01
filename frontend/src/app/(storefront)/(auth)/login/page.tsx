"use client";

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { forgetVisitedPages } from '@/app/actions/session';
import GoogleSignIn from '@/components/account/GoogleSignIn';
import LoginForm from '@/components/forms/LoginForm';
import { useConfirmedSignIn, useCustomerLogin } from '@/hook/auth.hook';
import { nextPath } from '@/libs/nextPath';
import type { LoginValues } from '@/schemas/auth.schema';

export default function Login() {
  const router = useRouter();
  const login = useCustomerLogin();
  // Someone who is already signed in does not need this page.
  const alreadySignedIn = useConfirmedSignIn() && login.isIdle;
  const demoEmail = process.env.NEXT_PUBLIC_DEMO_CUSTOMER_EMAIL ?? '';
  const demoPassword = process.env.NEXT_PUBLIC_DEMO_CUSTOMER_PASSWORD ?? '';
  const demoConfigured = Boolean(demoEmail && demoPassword);

  useEffect(() => {
    if (alreadySignedIn) void forgetVisitedPages().catch(() => undefined).then(() => router.replace(nextPath('/')));
  }, [alreadySignedIn, router]);

  const signIn = (values: LoginValues) => login.mutate(values, {
    onSuccess: () => {
      router.replace(nextPath('/'));
      router.refresh();
    },
  });

  return (
    <div className="min-h-screen flex items-center justify-center bg-card py-24 px-6">
      <div className="w-full max-w-md bg-card p-8 rounded-2xl border border-line">
        <h1 className="font-display text-4xl text-center mb-8">Welcome Back</h1>
        
        <LoginForm pending={login.isPending} onSubmit={signIn}>
          <p className="text-right text-sm"><Link href="/forgot-password" className="text-accent font-medium hover:underline">Forgot your password?</Link></p>
        </LoginForm>
        <GoogleSignIn />

        <div className="my-5 flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-line"/><span>or use demo access</span><span className="h-px flex-1 bg-line"/></div>
        <button type="button" disabled={login.isPending || !demoConfigured} onClick={() => signIn({ email: demoEmail, password: demoPassword })} className="btn btn-outline w-full disabled:cursor-not-allowed disabled:opacity-50">
          Login as a customer
        </button>
        {!demoConfigured && <p className="mt-2 text-center text-xs text-muted">Demo customer sign-in is not configured for this deployment.</p>}

        <p className="mt-8 text-center text-muted">
          Don&apos;t have an account? <Link href="/register" onClick={(event) => { event.preventDefault(); router.push(`/register${window.location.search}`); }} className="text-accent font-medium hover:underline">Sign Up</Link>
        </p>
        <p className="mt-3 text-center text-sm text-muted">
          Admin, Manager, or Staff? <Link href="/portal/login" className="text-accent font-medium hover:underline">Open the management portal</Link>
        </p>
      </div>
    </div>
  );
}
