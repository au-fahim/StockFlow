'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/libs/api';

export function useData<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    api<T>(path)
      .then((result) => {
        setData(result);
        setError('');
      })
      .catch((e: Error) => setError(e.message));
  }, [path]);
  useEffect(load, [load]);
  return { data, error, load };
}

/** Runs an action, shows its result, then reloads. */
export function useAction(after?: () => void) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<unknown>, success = '') => {
    setBusy(true);
    setMessage('');
    try {
      await action();
      setMessage(success);
      after?.();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return { run, busy, message };
}
