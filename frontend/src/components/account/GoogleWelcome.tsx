'use client';

import { useEffect } from 'react';
import { useSession } from '@/hook/auth.hook';
import { takeGoogleReturn } from '@/libs/nextPath';
import { notify } from '@/libs/notify';

/** Welcomes a customer who has just come back from Google. */
export default function GoogleWelcome() {
  const { status, me } = useSession();

  useEffect(() => {
    if (status === 'loading') return;
    if (takeGoogleReturn() && me) notify.success(`Welcome, ${me.name}. You are signed in.`);
  }, [status, me]);

  return null;
}
