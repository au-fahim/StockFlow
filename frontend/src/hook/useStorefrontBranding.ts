'use client';

import { useEffect, useState } from 'react';
import { api } from '@/libs/api';

export type StorefrontBranding = { id: string; name: string; slug: string; logoUrl: string | null; faviconUrl: string | null; description: string; returnWindowDays: number; heroSlides?: unknown[]; promoCards?: unknown[]; homeSections?: Record<string, string[]> };

// The navbar, footer and page text load together, so they share one request.
let pending: Promise<StorefrontBranding> | null = null;
const loadBranding = () => {
  pending ??= api<StorefrontBranding>('/storefront').finally(() => {
    pending = null;
  });
  return pending;
};

export function useStorefrontBranding() {
  const [branding, setBranding] = useState<StorefrontBranding | null>(null);
  useEffect(() => {
    let active = true;
    void loadBranding().then((value) => { if (active) { setBranding(value); if (value.faviconUrl) { let icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]'); if (!icon) { icon = document.createElement('link'); icon.rel = 'icon'; document.head.appendChild(icon); } icon.href = value.faviconUrl; } } }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  return branding;
}
