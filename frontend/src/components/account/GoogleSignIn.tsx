'use client';

import { useEffect, useState } from 'react';
import { api } from '@/libs/api';
import { markGoogleReturn, nextPath } from '@/libs/nextPath';
import { notify } from '@/libs/notify';

const problems: Record<string, string> = {
  cancelled: 'Google sign-in was cancelled.',
  staff: 'Google sign-in is for customers only. Use the management portal with your email and password.',
  inactive: 'This account is not active. Contact the store for help.',
  unverified: 'Google has not verified this email address. Verify it with Google, or sign in with a password.',
  use_password: 'An account with this email already exists. Sign in with your email and password.',
  failed: 'Google sign-in did not work. Try again.',
};

/** Customer sign-in with Google. Stays hidden until the store has set it up. */
export default function GoogleSignIn() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    let active = true;
    api<{ google: boolean }>('/auth/providers').then((options) => { if (active) setEnabled(options.google); }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    const code = url.searchParams.get('google');
    if (!code) return;
    notify.error(problems[code] ?? problems.failed);
    // Without this, a reload would show the same message again.
    url.searchParams.delete('google');
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}`);
  }, []);

  if (!enabled) return null;
  return (
    <a href={`/api/v1/auth/google?next=${encodeURIComponent(nextPath('/'))}`} onClick={markGoogleReturn} className="btn btn-outline mt-4 w-full gap-3">
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.66-.22-2.45H12v4.64h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.09 3.57-5.16 3.57-8.81Z" />
        <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.14-4.06 1.14-3.13 0-5.78-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z" />
        <path fill="#FBBC05" d="M5.28 14.28a7.2 7.2 0 0 1 0-4.56v-3.1h-4a12 12 0 0 0 0 10.76l4-3.1Z" />
        <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.43-3.43A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.28 6.62l4 3.1C6.22 6.88 8.87 4.77 12 4.77Z" />
      </svg>
      Continue with Google
    </a>
  );
}
