'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import ThemeToggle from '@/components/ui/ThemeToggle';
import LoginForm from '@/components/forms/LoginForm';
import { usePortalLogin } from '@/hook/auth.hook';
import StoreLogo from '@/components/ui/StoreLogo';
import { useStorefrontBranding } from '@/hook/useStorefrontBranding';
import { brandOf } from '@/libs/branding';
import type { LoginValues } from '@/schemas/auth.schema';

export default function PortalLoginPage() {
  const router = useRouter();
  const brand = brandOf(useStorefrontBranding());
  const login = usePortalLogin();
  const demoEmail = process.env.NEXT_PUBLIC_DEMO_ADMIN_EMAIL ?? '';
  const demoPassword = process.env.NEXT_PUBLIC_DEMO_ADMIN_PASSWORD ?? '';
  const demoConfigured = Boolean(demoEmail && demoPassword);

  const signIn = (values: LoginValues) => login.mutate(values, {
    onSuccess: () => {
      const next = new URLSearchParams(window.location.search).get('next');
      const destination = next === '/portal' || next?.startsWith('/portal/') && next !== '/portal/login'
        ? next
        : '/portal';
      router.replace(destination);
    },
  });

  return (
    <main className="portal-theme relative flex min-h-screen items-center justify-center bg-[var(--portal-canvas)] px-5 py-12">
      <ThemeToggle className="absolute! right-4 top-4 text-[var(--portal-ink)]" />
      <section className="w-full max-w-md rounded-2xl border bg-card p-7 shadow-sm sm:p-9">
        <Link href="/" className="text-sm font-semibold text-[var(--portal-green)] hover:underline">← Back to store</Link>
        <div className="mt-8 flex items-center gap-3"><StoreLogo url={brand.logoUrl} size={40} className="rounded-xl" /><p className="min-w-0 break-words text-lg font-bold text-[var(--portal-ink)]">{brand.name}</p></div>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--portal-green)]">Management portal</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[var(--portal-ink)]">Sign in</h1>
        <p className="mt-2 text-sm leading-6 text-[var(--portal-muted)]">For Admin, Manager, and Staff accounts.</p>

        <LoginForm theme="portal" pending={login.isPending} onSubmit={signIn} />
        <p className="mt-4 text-center text-sm"><Link href="/forgot-password" className="font-semibold text-[var(--portal-green)] hover:underline">Forgot your password?</Link></p>
        <div className="my-5 flex items-center gap-3 text-xs text-[var(--portal-muted)]"><span className="h-px flex-1 bg-[var(--portal-canvas)]"/><span>or use demo access</span><span className="h-px flex-1 bg-[var(--portal-canvas)]"/></div>
        <button type="button" disabled={login.isPending || !demoConfigured} onClick={() => signIn({ email: demoEmail, password: demoPassword })} className="w-full rounded-xl border px-4 py-3 text-sm font-semibold text-[var(--portal-ink)] hover:bg-[var(--portal-canvas)] disabled:cursor-not-allowed disabled:opacity-50">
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
