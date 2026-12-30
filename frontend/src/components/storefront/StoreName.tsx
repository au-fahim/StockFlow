'use client';

import { brandOf } from '@/libs/branding';
import { useStorefrontBranding } from '@/hook/useStorefrontBranding';

export default function StoreName() {
  return <>{brandOf(useStorefrontBranding()).name}</>;
}
