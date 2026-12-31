'use client';

import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, ApiError, errorMessage, type Me } from '@/libs/api';
import { notify } from '@/libs/notify';
import { takeGoogleReturn } from '@/libs/nextPath';

/** `left`: signed out with the button. `unknown`: the server could not be asked, which is not the same as signed out. */
type Status = 'loading' | 'in' | 'out' | 'left' | 'unknown';
interface SessionValue {
  status: Status;
  me: Me | null;
  /** Asks the server again and returns the signed-in person. Call this after signing in. */
  refresh: () => Promise<Me | null>;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [session, setSession] = useState<{ status: Status; me: Me | null }>({ status: 'loading', me: null });

  const refresh = useCallback(() => api<Me>('/auth/me')
    .then((me) => {
      setSession({ status: 'in', me });
      return me;
    })
    .catch((problem: unknown) => {
      setSession({ status: problem instanceof ApiError && problem.status === 401 ? 'out' : 'unknown', me: null });
      return null;
    }), []);

  useEffect(() => {
    void refresh().then((me) => {
      if (takeGoogleReturn() && me) notify.success(`Welcome, ${me.name}. You are signed in.`);
    });
  }, [refresh]);

  const signOut = useCallback(async () => {
    try {
      await api('/auth/logout', 'POST');
    } catch (problem) {
      notify.error(errorMessage(problem, 'Could not sign out. Try again.'));
      return;
    }
    setSession({ status: 'left', me: null });
    notify.success('You are signed out.');
    router.replace('/');
    router.refresh();
  }, [router]);

  const value = useMemo(() => ({ ...session, refresh, signOut }), [session, refresh, signOut]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) throw new Error('useSession must be used within a SessionProvider');
  return context;
}
