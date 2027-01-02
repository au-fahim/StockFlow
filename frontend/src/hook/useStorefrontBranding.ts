'use client';

import { useBranding } from '@/providers/BrandingProvider';

export const useStorefrontBranding = () => useBranding().branding;
