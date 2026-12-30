'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/libs/api';
import { notify } from '@/libs/notify';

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

/** Runs an action, reports its result in a toast, then reloads. */
export function useAction(after?: () => void) {
  const [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<unknown>, success = '') => {
    setBusy(true);
    try {
      await action();
      if (success) notify.success(success);
      after?.();
    } catch (e) {
      notify.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return { run, busy };
}
