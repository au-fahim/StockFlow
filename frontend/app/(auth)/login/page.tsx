"use client";

import { ArrowLeft, Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import AuthSplitShell, { type AuthShowcaseSlide } from '@/components/auth/AuthSplitShell';
import GoogleAuthButton from '@/components/auth/GoogleAuthButton';
import { notify } from '@/components/ui/notify';
import { ApiError, api, type Me } from '@/lib/api';

type AuthStep = 'login' | 'forgot' | 'reset';

const inputWithIconClass =
  'w-full pl-11 pr-4 py-3 bg-surface/60 border border-line rounded-xl text-base sm:text-sm focus:outline-none focus:border-accent focus:bg-white transition-colors';

const LOGIN_SLIDES: readonly AuthShowcaseSlide[] = [
  {
    src: '/images/login-portal.jpg',
    alt: 'Minimalist frosted-glass sign-in card and metallic access keycard illustration',
    eyebrow: 'Member Portal',
    headline: 'Your wardrobe,',
    accent: 'right where you left it',
    caption: 'Find your orders, saved pieces, and account details all in one place.',
  },
];

const BUSINESS_ROLES = new Set(['ADMIN', 'MANAGER', 'STAFF']);

function resolveDashboardPath(me: Me | null, redirectParam: string | null) {
  if (redirectParam && redirectParam.startsWith('/') && !redirectParam.startsWith('//')) {
    return redirectParam;
  }
  const role = me?.membership?.role ?? me?.memberships?.[0]?.role ?? null;
  return role && BUSINESS_ROLES.has(role) ? '/dashboard/admin' : '/dashboard/user';
}

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get('redirect');

  const [step, setStep] = useState<AuthStep>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const clearFeedback = () => {
    setError('');
    setNotice('');
    setFieldErrors({});
  };

  const applyError = (err: unknown, fallbackTitle: string) => {
    if (err instanceof ApiError) {
      setError(err.message);
      setFieldErrors(err.errors ?? {});
      notify.error(fallbackTitle, err.message);
    } else {
      const msg = err instanceof Error ? err.message : 'Something went wrong';
      setError(msg);
      setFieldErrors({});
      notify.error(fallbackTitle, msg);
    }
  };

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    clearFeedback();

    const normalizedEmail = email.trim().toLowerCase();
    if (password.length < 8) {
      setFieldErrors({ password: ['Password needs at least 8 characters'] });
      return;
    }

    setBusy(true);
    try {
      await api('/auth/login', 'POST', {
        email: normalizedEmail,
        password,
      });

      const me = await api<Me>('/auth/me').catch(() => null);
      notify.success('Signed in', me?.name ? `Welcome back, ${me.name}.` : 'Welcome back to Daisy.');
      router.push(resolveDashboardPath(me, redirectParam));
      router.refresh();
    } catch (err) {
      applyError(err, 'Sign in failed');
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    clearFeedback();

    const normalizedEmail = email.trim().toLowerCase();
    setBusy(true);
    try {
      await api('/auth/forgot-password', 'POST', { email: normalizedEmail });
      setEmail(normalizedEmail);
      setOtp('');
      setNewPassword('');
      setNotice('If an account exists for this email, a 6-digit reset code has been sent.');
      notify.info('Reset code sent', 'Check your inbox for the 6-digit verification code.');
      setStep('reset');
    } catch (err) {
      applyError(err, 'Could not send reset code');
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    clearFeedback();

    setBusy(true);
    try {
      await api('/auth/reset-password', 'POST', {
        email: email.trim().toLowerCase(),
        otp: otp.trim(),
        newPassword,
      });
      setPassword('');
      setOtp('');
      setNewPassword('');
      setNotice('Password reset successful. Please sign in with your new password.');
      notify.success('Password updated', 'You can now sign in with your new password.');
      setStep('login');
    } catch (err) {
      applyError(err, 'Password reset failed');
    } finally {
      setBusy(false);
    }
  };

  const firstFieldError = (field: string) => fieldErrors[field]?.[0];

  const heading =
    step === 'login'
      ? {
          title: 'Welcome back',
          subtitle: 'Login to your Daisy account',
        }
      : step === 'forgot'
        ? {
            title: 'Forgot password',
            subtitle: 'Enter your email to receive a 6-digit reset code.',
          }
        : {
            title: 'Set new password',
            subtitle: `Enter the 6-digit code sent to ${email}.`,
          };

  return (
    <AuthSplitShell
      eyebrow={step === 'login' ? 'Member Portal' : 'Account Recovery'}
      title={heading.title}
      subtitle={heading.subtitle}
      footerText="Don't have an account?"
      footerLinkLabel="Sign up"
      footerLinkHref="/register"
      slides={LOGIN_SLIDES}
    >
            {step === 'login' && (
              <form className="space-y-4 sm:space-y-5" onSubmit={handleLogin}>
                {notice && (
                  <p className="text-sm text-success bg-success/8 border border-success/20 rounded-xl px-3.5 py-2.5">
                    {notice}
                  </p>
                )}

                <div>
                  <label htmlFor="login-email" className="block text-sm font-medium text-ink mb-2">
                    Email
                  </label>
                  <div className="relative">
                    <Mail
                      size={17}
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                    />
                    <input
                      id="login-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      className={inputWithIconClass}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                  {firstFieldError('email') && (
                    <p className="mt-1.5 text-xs text-signal">{firstFieldError('email')}</p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label htmlFor="login-password" className="block text-sm font-medium text-ink">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        clearFeedback();
                        setStep('forgot');
                      }}
                      className="text-xs font-medium text-accent hover:underline"
                    >
                      Forgot your password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock
                      size={17}
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                    />
                    <input
                      id="login-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      minLength={8}
                      maxLength={72}
                      className={`${inputWithIconClass} pr-12`}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-muted hover:text-ink transition-colors"
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {firstFieldError('password') && (
                    <p className="mt-1.5 text-xs text-signal">{firstFieldError('password')}</p>
                  )}
                </div>

                {error && (
                  <p role="alert" className="text-sm text-signal bg-signal/5 border border-signal/20 rounded-xl px-3.5 py-2.5">
                    {error}
                  </p>
                )}

                <button type="submit" className="btn btn-primary w-full" disabled={busy}>
                  {busy && <Loader2 size={16} className="animate-spin" />}
                  {busy ? 'Signing in…' : 'Login'}
                </button>

                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-line" />
                  <span className="mx-3 shrink-0 text-xs uppercase tracking-wider text-muted">
                    Or continue with
                  </span>
                  <div className="flex-grow border-t border-line" />
                </div>

                <GoogleAuthButton disabled={busy} />
              </form>
            )}

            {step === 'forgot' && (
              <form className="space-y-4 sm:space-y-5" onSubmit={handleForgotPassword}>
                <button
                  type="button"
                  onClick={() => {
                    clearFeedback();
                    setStep('login');
                  }}
                  className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink transition-colors"
                >
                  <ArrowLeft size={15} />
                  Back to Login
                </button>

                <div>
                  <label htmlFor="forgot-email" className="block text-sm font-medium text-ink mb-2">
                    Email
                  </label>
                  <div className="relative">
                    <Mail
                      size={17}
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                    />
                    <input
                      id="forgot-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      className={inputWithIconClass}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                  {firstFieldError('email') && (
                    <p className="mt-1.5 text-xs text-signal">{firstFieldError('email')}</p>
                  )}
                </div>

                {error && (
                  <p role="alert" className="text-sm text-signal bg-signal/5 border border-signal/20 rounded-xl px-3.5 py-2.5">
                    {error}
                  </p>
                )}

                <button type="submit" className="btn btn-primary w-full" disabled={busy}>
                  {busy && <Loader2 size={16} className="animate-spin" />}
                  {busy ? 'Sending Reset Code…' : 'Send Reset Code'}
                </button>
              </form>
            )}

            {step === 'reset' && (
              <form className="space-y-4 sm:space-y-5" onSubmit={handleResetPassword}>
                <button
                  type="button"
                  onClick={() => {
                    clearFeedback();
                    setStep('forgot');
                  }}
                  className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink transition-colors"
                >
                  <ArrowLeft size={15} />
                  Change email
                </button>

                {notice && (
                  <p className="text-sm text-success bg-success/8 border border-success/20 rounded-xl px-3.5 py-2.5">
                    {notice}
                  </p>
                )}

                <div>
                  <label htmlFor="reset-otp" className="block text-sm font-medium text-ink mb-2">
                    6-Digit Reset Code
                  </label>
                  <input
                    id="reset-otp"
                    name="otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="000000"
                    maxLength={6}
                    pattern="\d{6}"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="w-full px-4 py-3 bg-surface/60 border border-line rounded-xl text-center tracking-[0.4em] font-mono text-lg sm:text-base focus:outline-none focus:border-accent focus:bg-white transition-colors"
                    required
                  />
                  {firstFieldError('otp') && (
                    <p className="mt-1.5 text-xs text-signal">{firstFieldError('otp')}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="reset-password" className="block text-sm font-medium text-ink mb-2">
                    New Password
                  </label>
                  <div className="relative">
                    <Lock
                      size={17}
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                    />
                    <input
                      id="reset-password"
                      name="newPassword"
                      type={showNewPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="At least 8 characters"
                      minLength={8}
                      maxLength={72}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className={`${inputWithIconClass} pr-12`}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((v) => !v)}
                      aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-muted hover:text-ink transition-colors"
                    >
                      {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {firstFieldError('newPassword') && (
                    <p className="mt-1.5 text-xs text-signal">{firstFieldError('newPassword')}</p>
                  )}
                </div>

                {error && (
                  <p role="alert" className="text-sm text-signal bg-signal/5 border border-signal/20 rounded-xl px-3.5 py-2.5">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  className="btn btn-primary w-full"
                  disabled={busy || otp.length !== 6}
                >
                  {busy && <Loader2 size={16} className="animate-spin" />}
                  {busy ? 'Resetting Password…' : 'Reset Password'}
                </button>
              </form>
            )}

    </AuthSplitShell>
  );
}

export default function Login() {
  return (
    <Suspense fallback={null}>
      <LoginContent />
    </Suspense>
  );
}
