"use client";

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/libs/api';
import { useAction } from '@/hook/useApi';

export default function Login() {
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { run, busy, message } = useAction();
  const demoEmail = process.env.NEXT_PUBLIC_DEMO_CUSTOMER_EMAIL ?? '';
  const demoPassword = process.env.NEXT_PUBLIC_DEMO_CUSTOMER_PASSWORD ?? '';
  const demoConfigured = Boolean(demoEmail && demoPassword);

  const signIn = async (loginEmail: string, loginPassword: string) => {
    await api('/auth/login', 'POST', { email: loginEmail, password: loginPassword });
    const next = new URLSearchParams(window.location.search).get('next');
    const destination = next === '/dashboard/user' || next?.startsWith('/dashboard/user/')
      ? next
      : '/dashboard/user';
    router.replace(destination);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void run(() => signIn(email, password));
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-white py-24 px-6">
      <div className="w-full max-w-md bg-white p-8 rounded-2xl border border-line">
        <h1 className="font-display text-4xl text-center mb-8">Welcome Back</h1>
        
        <form className="space-y-6" onSubmit={handleSubmit}>
          <div>
            <label className="block font-medium mb-2">Email Address</label>
            <input 
              type="email" 
              className="w-full px-4 py-3 bg-white border border-line rounded focus:outline-none focus:border-accent"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          
          <div>
            <label className="block font-medium mb-2">Password</label>
            <input 
              type="password" 
              className="w-full px-4 py-3 bg-white border border-line rounded focus:outline-none focus:border-accent"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {message && <p role="alert" className="text-sm text-red-600">{message}</p>}

          <button type="submit" className="btn btn-primary w-full" disabled={busy}>
            Sign In
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-line"/><span>or use demo access</span><span className="h-px flex-1 bg-line"/></div>
        <button type="button" disabled={busy || !demoConfigured} onClick={() => void run(() => signIn(demoEmail, demoPassword))} className="btn btn-outline w-full disabled:cursor-not-allowed disabled:opacity-50">
          Login as a customer
        </button>
        {!demoConfigured && <p className="mt-2 text-center text-xs text-muted">Demo customer sign-in is not configured for this deployment.</p>}

        <p className="mt-8 text-center text-muted">
          Don&apos;t have an account? <Link href="/register" className="text-accent font-medium hover:underline">Sign Up</Link>
        </p>
        <p className="mt-3 text-center text-sm text-muted">
          Admin, Manager, or Staff? <Link href="/portal/login" className="text-accent font-medium hover:underline">Open the management portal</Link>
        </p>
      </div>
    </div>
  );
}
