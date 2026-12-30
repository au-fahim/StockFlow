'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import ThemeToggle from '@/components/ui/ThemeToggle';
import { api, type Me } from '@/libs/api';
import { notify } from '@/libs/notify';
import StoreLogo from '@/components/ui/StoreLogo';
import { useStorefrontBranding } from '@/hook/useStorefrontBranding';
import { brandOf } from '@/libs/branding';

export default function PortalLoginPage() {
  const router = useRouter();
  const brand = brandOf(useStorefrontBranding());
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const demoEmail = process.env.NEXT_PUBLIC_DEMO_ADMIN_EMAIL ?? '';
  const demoPassword = process.env.NEXT_PUBLIC_DEMO_ADMIN_PASSWORD ?? '';
  const demoConfigured = Boolean(demoEmail && demoPassword);

  const login = async (loginEmail: string, loginPassword: string) => {
    setBusy(true);

    try {
      await api('/auth/login', 'POST', { email: loginEmail, password: loginPassword });
      const me = await api<Me>('/auth/me');
      if (!me.memberships.some((membership) => ['ADMIN', 'MANAGER', 'STAFF'].includes(membership.role))) {
        await api('/auth/logout', 'POST').catch(() => undefined);
        notify.error('This account has no Admin, Manager, or Staff portal access. Use the customer sign-in instead.');
        return;
      }

      const next = new URLSearchParams(window.location.search).get('next');
      const destination = next === '/portal' || next?.startsWith('/portal/') && next !== '/portal/login'
        ? next
        : '/portal';
      router.replace(destination);
    } catch (problem) {
      notify.error(problem instanceof Error ? problem.message : 'Could not sign in. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void login(email, password);
  };

  return (
    <main className="portal-theme relative flex min-h-screen items-center justify-center bg-[var(--portal-canvas)] px-5 py-12">
      <ThemeToggle className="absolute! right-4 top-4 text-[var(--portal-ink)]" />
      <section className="w-full max-w-md rounded-2xl border bg-card p-7 shadow-sm sm:p-9">
        <Link href="/" className="text-sm font-semibold text-[var(--portal-green)] hover:underline">← Back to store</Link>
        <div className="mt-8 flex items-center gap-3"><StoreLogo url={brand.logoUrl} size={40} className="rounded-xl" /><p className="min-w-0 break-words text-lg font-bold text-[var(--portal-ink)]">{brand.name}</p></div>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--portal-green)]">Management portal</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[var(--portal-ink)]">Sign in</h1>
        <p className="mt-2 text-sm leading-6 text-[var(--portal-muted)]">For Admin, Manager, and Staff accounts.</p>

        <form className="mt-7 space-y-5" onSubmit={(event) => void submit(event)}>
          <label className="block text-sm font-medium text-[var(--portal-ink)]">
            Email address
            <input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1.5 w-full rounded-xl border px-3.5 py-3 text-sm outline-none focus:border-[var(--portal-green)]" />
          </label>
          <label className="block text-sm font-medium text-[var(--portal-ink)]">
            Password
            <input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1.5 w-full rounded-xl border px-3.5 py-3 text-sm outline-none focus:border-[var(--portal-green)]" />
          </label>
          <button type="submit" disabled={busy} className="w-full rounded-xl bg-[var(--portal-solid)] px-4 py-3 text-sm font-semibold text-white hover:bg-[var(--portal-solid-hover)] disabled:cursor-wait disabled:opacity-60">
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <p className="mt-4 text-center text-sm"><Link href="/forgot-password" className="font-semibold text-[var(--portal-green)] hover:underline">Forgot your password?</Link></p>
        <div className="my-5 flex items-center gap-3 text-xs text-[var(--portal-muted)]"><span className="h-px flex-1 bg-[var(--portal-canvas)]"/><span>or use demo access</span><span className="h-px flex-1 bg-[var(--portal-canvas)]"/></div>
        <button type="button" disabled={busy || !demoConfigured} onClick={() => void login(demoEmail, demoPassword)} className="w-full rounded-xl border px-4 py-3 text-sm font-semibold text-[var(--portal-ink)] hover:bg-[var(--portal-canvas)] disabled:cursor-not-allowed disabled:opacity-50">
          Login as an Admin
        </button>
        {!demoConfigured && <p className="mt-2 text-center text-xs text-[var(--portal-muted)]">Demo admin sign-in is not configured for this deployment.</p>}
        <p className="mt-6 text-center text-sm text-[var(--portal-muted)]">
          Customer account? <Link href="/login" className="font-semibold text-[var(--portal-green)] hover:underline">Sign in here</Link>
        </p>
      </section>
    </main>
  );
}
