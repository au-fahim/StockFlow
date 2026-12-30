'use client';

import { useEffect, useState } from 'react';
import { api } from '@/libs/api';

export type StorefrontBranding = { id: string; name: string; slug: string; logoUrl: string | null; faviconUrl: string | null; description: string; heroSlides?: unknown[]; promoCards?: unknown[]; homeSections?: Record<string, string[]> };

export function useStorefrontBranding() {
  const [branding, setBranding] = useState<StorefrontBranding | null>(null);
  useEffect(() => {
    let active = true;
    void api<StorefrontBranding>('/storefront').then((value) => { if (active) { setBranding(value); let icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]'); if (value.faviconUrl) { if (!icon) { icon = document.createElement('link'); icon.rel = 'icon'; document.head.appendChild(icon); } icon.href = value.faviconUrl; } else icon?.remove(); } }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  return branding;
}
