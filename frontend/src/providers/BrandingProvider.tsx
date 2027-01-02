'use client';

import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useMemo } from 'react';
import { expireBranding } from '@/app/actions/branding';
import { useStorefront } from '@/hook/storefront.hook';
import type { StorefrontBranding } from '@/libs/branding';
import { storefrontKeys } from '@/libs/query-keys';

interface BrandingValue {
  branding: StorefrontBranding | null;
  /** Call after saving a new name, logo or icon. */
  refresh: () => Promise<void>;
}

const BrandingContext = createContext<BrandingValue>({ branding: null, refresh: async () => undefined });

export function BrandingProvider({ initial, children }: { initial: StorefrontBranding | null; children: React.ReactNode }) {
  const queryClient = useQueryClient();
  // The page may come from a cache, so the current branding is always checked once.
  const { data: latest } = useStorefront();

  const refresh = useCallback(async () => {
    try {
      // The action also sends back the current page with the new tab title and icon.
      await expireBranding();
      await queryClient.invalidateQueries({ queryKey: storefrontKeys.detail() });
    } catch {
      // The change is saved; other pages pick it up within a minute.
    }
  }, [queryClient]);

  const value = useMemo(() => ({ branding: latest ?? initial, refresh }), [latest, initial, refresh]);
  return <BrandingContext.Provider value={value}>{children}</BrandingContext.Provider>;
}

export const useBranding = () => useContext(BrandingContext);
