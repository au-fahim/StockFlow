import 'server-only';
import type { StorefrontBranding } from '@/libs/branding';

export const BRANDING_TAG = 'store-branding';
export const apiOrigin = process.env.API_URL ?? 'http://localhost:5000';

/** Returns null when the API cannot be reached, so pages still render with the default name. */
export async function getBranding(): Promise<StorefrontBranding | null> {
  try {
    const response = await fetch(`${apiOrigin}/api/v1/storefront`, {
      next: { tags: [BRANDING_TAG], revalidate: 60 },
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return null;
    const { data } = (await response.json()) as { data: StorefrontBranding };
    const { id, name, slug, logoUrl, faviconUrl, description, returnWindowDays } = data;
    return { id, name, slug, logoUrl, faviconUrl, description, returnWindowDays };
  } catch {
    return null;
  }
}
