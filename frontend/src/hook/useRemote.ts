'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiPage, errorMessage, type PageMeta } from '@/libs/api';

interface Result<T> {
  path: string;
  data: T | null;
  meta: PageMeta | null;
  error: string;
}

/** Loads a GET endpoint. Pass null while the path is not known yet. */
export function useRemote<T>(path: string | null) {
  const [result, setResult] = useState<Result<T> | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!path) return;
    let active = true;
    apiPage<T>(path)
      .then(({ data, meta }) => {
        if (active) setResult({ path, data, meta: meta ?? null, error: '' });
      })
      .catch((error: unknown) => {
        if (active) setResult({ path, data: null, meta: null, error: errorMessage(error) });
      });
    return () => {
      active = false;
    };
  }, [path, version]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  // A result for an older path is never shown for the new one.
  const current = path && result?.path === path ? result : null;
  return {
    data: current?.data ?? null,
    meta: current?.meta ?? null,
    error: current?.error ?? '',
    loading: Boolean(path) && !current,
    reload,
  };
}

/** Runs one write at a time and keeps its outcome for display. */
export function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const submit = async (action: () => Promise<unknown>, success = 'Saved.') => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
      setNotice(success);
      return true;
    } catch (problem) {
      setError(errorMessage(problem));
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { submit, busy, error, notice };
}
