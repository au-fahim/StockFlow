'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { expireBranding } from '@/app/actions/branding';
import { api } from '@/libs/api';
import type { StorefrontBranding } from '@/libs/branding';

interface BrandingValue {
  branding: StorefrontBranding | null;
  /** Call after saving a new name, logo or icon. */
  refresh: () => Promise<void>;
}

const BrandingContext = createContext<BrandingValue>({ branding: null, refresh: async () => undefined });

export function BrandingProvider({ initial, children }: { initial: StorefrontBranding | null; children: React.ReactNode }) {
  const [latest, setLatest] = useState<StorefrontBranding | null>(null);

  // The page may come from a cache, so the current branding is always checked once.
  useEffect(() => {
    let active = true;
    api<StorefrontBranding>('/storefront').then((value) => { if (active) setLatest(value); }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  const refresh = useCallback(async () => {
    try {
      // The action also sends back the current page with the new tab title and icon.
      await expireBranding();
      setLatest(await api<StorefrontBranding>('/storefront'));
    } catch {
      // The change is saved; other pages pick it up within a minute.
    }
  }, []);

  const value = useMemo(() => ({ branding: latest ?? initial, refresh }), [latest, initial, refresh]);
  return <BrandingContext.Provider value={value}>{children}</BrandingContext.Provider>;
}

export const useBranding = () => useContext(BrandingContext);
