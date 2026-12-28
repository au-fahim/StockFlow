"use client";

import { Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import AuthSplitShell, { type AuthShowcaseSlide } from '@/components/auth/AuthSplitShell';
import { ApiError, api } from '@/lib/api';

const RESEND_COOLDOWN_SECONDS = 60;

const REGISTER_SLIDES: readonly AuthShowcaseSlide[] = [
  {
    src: '/images/register-account.jpg',
    alt: 'Minimalist frosted-glass member profile card illustration',
    eyebrow: 'Step 01 · Create Profile',
    headline: 'Your personal',
    accent: 'member space',
    caption: 'Set up your profile in seconds for saved addresses, wishlists, and faster checkout.',
  },
  {
    src: '/images/register-verify.jpg',
    alt: 'Minimalist ivory envelope with glowing security seal and key',
    eyebrow: 'Step 02 · Secure Access',
    headline: 'Verified',
    accent: 'with care',
    caption: 'One-time email verification keeps your account, orders, and preferences protected.',
  },
  {
    src: '/images/register-welcome.jpg',
    alt: 'Frosted-glass membership pass and ribboned boutique parcel',
    eyebrow: 'Step 03 · Member Perks',
    headline: 'Welcome to',
    accent: 'Daisy',
    caption: 'Enjoy live order tracking, effortless returns, and early access to seasonal edits.',
  },
];

const inputClass =
  'w-full px-4 py-3 bg-surface/60 border border-line rounded-xl text-base sm:text-sm focus:outline-none focus:border-accent focus:bg-white transition-colors';

export default function Register() {
  const router = useRouter();

  const [step, setStep] = useState<'details' | 'verify'>('details');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [otp, setOtp] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const applyError = (err: unknown) => {
    if (err instanceof ApiError) {
      setError(err.message);
      setFieldErrors(err.errors ?? {});
    } else {
      setError(err instanceof Error ? err.message : 'Something went wrong');
      setFieldErrors({});
    }
  };

  const handleRegister = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    setFieldErrors({});

    const normalizedEmail = email.trim().toLowerCase();
    const trimmedPhone = phone.trim();
    const payload = {
      name: name.trim(),
      email: normalizedEmail,
      password,
      ...(trimmedPhone ? { phone: trimmedPhone } : {}),
    };

    try {
      await api('/auth/register', 'POST', payload);
      setEmail(normalizedEmail);
      setOtp('');
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setNotice('We sent a 6-digit verification code to your email. It expires in 5 minutes.');
      setStep('verify');
    } catch (err) {
      applyError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    setFieldErrors({});

    try {
      await api('/auth/register/verify', 'POST', {
        email: email.trim().toLowerCase(),
        otp: otp.trim(),
      });
      router.push('/dashboard/user');
      router.refresh();
    } catch (err) {
      applyError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    setFieldErrors({});

    try {
      await api('/auth/register/resend', 'POST', {
        email: email.trim().toLowerCase(),
      });
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setNotice('A new 6-digit verification code has been sent.');
    } catch (err) {
      applyError(err);
    } finally {
      setBusy(false);
    }
  };

  const firstFieldError = (field: string) => fieldErrors[field]?.[0];

  return (
    <AuthSplitShell
      eyebrow={step === 'details' ? 'Join Daisy' : 'Email Verification'}
      title={step === 'details' ? 'Create account' : 'Verify your email'}
      subtitle={
        step === 'details'
          ? 'Unlock faster checkout, order tracking, and curated wardrobe updates.'
          : `Enter the 6-digit code sent to ${email}.`
      }
      footerText="Already have an account?"
      footerLinkLabel="Sign In"
      footerLinkHref="/login"
      slides={REGISTER_SLIDES}
    >
      {step === 'details' ? (
        <form className="space-y-4 sm:space-y-5" onSubmit={handleRegister}>
          <div>
            <label htmlFor="register-name" className="block text-sm font-medium text-ink mb-2">
              Full Name
            </label>
            <input
              id="register-name"
              type="text"
              name="name"
              autoComplete="name"
              placeholder="Your full name"
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
              required
            />
            {firstFieldError('name') && (
              <p className="mt-1.5 text-xs text-signal">{firstFieldError('name')}</p>
            )}
          </div>

          <div>
            <label htmlFor="register-email" className="block text-sm font-medium text-ink mb-2">
              Email Address
            </label>
            <input
              id="register-email"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
              required
            />
            {firstFieldError('email') && (
              <p className="mt-1.5 text-xs text-signal">{firstFieldError('email')}</p>
            )}
          </div>

          <div>
            <label htmlFor="register-phone" className="block text-sm font-medium text-ink mb-2">
              Phone Number <span className="text-muted font-normal">(optional)</span>
            </label>
            <input
              id="register-phone"
              type="tel"
              name="phone"
              autoComplete="tel"
              placeholder="+880 1XXX-XXXXXX"
              maxLength={20}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={inputClass}
            />
            {firstFieldError('phone') && (
              <p className="mt-1.5 text-xs text-signal">{firstFieldError('phone')}</p>
            )}
          </div>

          <div>
            <label htmlFor="register-password" className="block text-sm font-medium text-ink mb-2">
              Password
            </label>
            <div className="relative">
              <input
                id="register-password"
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete="new-password"
                placeholder="At least 8 characters"
                minLength={8}
                maxLength={72}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${inputClass} pr-12`}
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
            {busy ? 'Sending Verification Code…' : 'Continue'}
          </button>
        </form>
      ) : (
        <form className="space-y-5" onSubmit={handleVerify}>
          <button
            type="button"
            onClick={() => {
              setStep('details');
              setError('');
              setNotice('');
              setFieldErrors({});
            }}
            className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink transition-colors"
          >
            <ArrowLeft size={15} />
            Edit registration details
          </button>

          {notice && (
            <p className="text-sm text-success bg-success/8 border border-success/20 rounded-xl px-3.5 py-2.5">
              {notice}
            </p>
          )}

          <div>
            <label htmlFor="register-otp" className="block text-sm font-medium text-ink mb-2">
              6-Digit Verification Code
            </label>
            <input
              id="register-otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="000000"
              maxLength={6}
              pattern="\d{6}"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className={`${inputClass} text-center tracking-[0.4em] font-mono text-lg sm:text-base`}
              required
            />
            {firstFieldError('otp') && (
              <p className="mt-1.5 text-xs text-signal">{firstFieldError('otp')}</p>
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
            {busy ? 'Verifying…' : 'Verify & Create Account'}
          </button>

          <div className="text-center">
            <button
              type="button"
              onClick={handleResend}
              disabled={busy || cooldown > 0}
              className="text-sm font-medium text-accent hover:underline disabled:text-muted disabled:no-underline disabled:cursor-not-allowed py-1"
            >
              {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend verification code'}
            </button>
          </div>
        </form>
      )}
    </AuthSplitShell>
  );
}
