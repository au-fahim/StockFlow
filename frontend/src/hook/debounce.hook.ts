'use client';

import { useEffect, useState } from 'react';

/** Follows `value` after it has stayed the same for a moment, so a search does not ask the server for every letter. */
export function useDebounced<T>(value: T, delay = 300) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}
