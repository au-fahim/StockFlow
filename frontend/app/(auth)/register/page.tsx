"use client";

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAction } from '@/lib/useApi';

export default function Register() {
  const router = useRouter();

  const { run, busy, message } = useAction();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    run(async () => {
      await api('/auth/register', 'POST', body);
      router.push('/dashboard/user');
    });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-white py-24 px-6">
      <div className="w-full max-w-md bg-white p-8 rounded-2xl border border-line">
        <h1 className="font-display text-4xl text-center mb-8">Create Account</h1>
        
        <form className="space-y-6" onSubmit={handleSubmit}>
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
              className="w-full px-4 py-3 bg-white border border-line rounded focus:outline-none focus:border-accent"
              required
            />
          </div>
          
          <div>
            <label className="block font-medium mb-2">Password</label>
            <input 
              type="password"
              name="password"
              minLength={8}
              maxLength={72}
              className="w-full px-4 py-3 bg-white border border-line rounded focus:outline-none focus:border-accent"
              required
            />
          </div>

          {message && <p role="alert" className="text-sm text-red-600">{message}</p>}

          <button type="submit" className="btn btn-primary w-full" disabled={busy}>
            Sign Up
          </button>
        </form>


        <p className="mt-8 text-center text-muted">
          Already have an account? <Link href="/login" className="text-accent font-medium hover:underline">Sign In</Link>
        </p>
      </div>
    </div>
  );
}
