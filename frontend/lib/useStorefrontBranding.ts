'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

export type StorefrontBranding = { id: string; name: string; slug: string; logoUrl: string | null; description: string };

export function useStorefrontBranding() {
  const [branding, setBranding] = useState<StorefrontBranding | null>(null);
  useEffect(() => {
    let active = true;
    void api<StorefrontBranding>('/storefront').then((value) => { if (active) setBranding(value); }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  return branding;
}
